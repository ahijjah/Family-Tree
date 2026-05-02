import { NextRequest, NextResponse } from 'next/server'
import { pool } from '@/lib/db'
import { getSession } from '@/lib/session'
import { assertMember, isContributor, handlePermissionError } from '@/lib/permissions'
import { apiError } from '@/lib/errors'

/**
 * PUT — set or clear the child-spouse association for an existing child.
 *
 * Body: { associated_spouse_person_id: string | null }
 *   - string  → upsert the association (insert or replace)
 *   - null    → delete the association (clear)
 *
 * Validation:
 *   1. personId must exist in this tree.
 *   2. personId must have a primary parent (only children can have associations).
 *   3. If setting: associated_spouse_person_id must be a valid spouse of that primary parent.
 *   4. One association per child — the UNIQUE constraint + ON CONFLICT handles this.
 */
export async function PUT(
  req: NextRequest,
  { params }: { params: { id: string; personId: string } }
) {
  const session = await getSession()
  if (!session) return apiError(401, 'Not authenticated')

  try {
    const membership = await assertMember(params.id, session.userId)
    const body = await req.json()
    const { associated_spouse_person_id } = body

    if (isContributor(membership)) {
      const { rows } = await pool.query(
        `INSERT INTO pending_changes (tree_id, submitted_by, action_type, payload_json)
         VALUES ($1, $2, 'update_spouse_association', $3) RETURNING id`,
        [params.id, session.userId, JSON.stringify({
          personId: params.personId,
          associated_spouse_person_id: associated_spouse_person_id ?? null,
        })]
      )
      return NextResponse.json(
        { pending: true, changeId: rows[0].id, message: 'Change submitted for review' },
        { status: 202 }
      )
    }

    const client = await pool.connect()
    try {
      await client.query('BEGIN')

      // Confirm person exists in this tree.
      const personRes = await client.query(
        'SELECT id FROM persons WHERE id = $1 AND tree_id = $2',
        [params.personId, params.id]
      )
      if (!personRes.rows[0]) {
        await client.query('ROLLBACK')
        return apiError(404, 'Person not found in this tree')
      }

      // Confirm person has a primary parent — only children can have associations.
      const parentRes = await client.query(
        'SELECT primary_parent_person_id FROM primary_parent_links WHERE child_person_id = $1 AND tree_id = $2',
        [params.personId, params.id]
      )
      if (!parentRes.rows[0]) {
        await client.query('ROLLBACK')
        return apiError(400, 'This person has no primary parent — only children can have a spouse association')
      }
      const primaryParentId: string = parentRes.rows[0].primary_parent_person_id

      if (!associated_spouse_person_id) {
        // Clear association.
        await client.query(
          'DELETE FROM child_spouse_associations WHERE tree_id = $1 AND child_person_id = $2',
          [params.id, params.personId]
        )
        await client.query('COMMIT')
        return NextResponse.json({ association: null })
      }

      // Validate the selected spouse is a real spouse of the primary parent.
      const spouseCheck = await client.query(
        `SELECT id FROM spouse_links
         WHERE tree_id = $1
           AND (
             (person_id = $2 AND spouse_person_id = $3)
             OR (person_id = $3 AND spouse_person_id = $2)
           )`,
        [params.id, primaryParentId, associated_spouse_person_id]
      )
      if (!spouseCheck.rows[0]) {
        await client.query('ROLLBACK')
        return apiError(400, 'Selected person is not a valid spouse of the primary parent')
      }

      // Upsert: insert or replace. The UNIQUE constraint on (tree_id, child_person_id)
      // ensures only one association per child.
      const assocRes = await client.query(
        `INSERT INTO child_spouse_associations
           (tree_id, child_person_id, primary_parent_person_id, associated_spouse_person_id)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT ON CONSTRAINT child_spouse_assoc_unique_child
         DO UPDATE SET
           primary_parent_person_id    = EXCLUDED.primary_parent_person_id,
           associated_spouse_person_id = EXCLUDED.associated_spouse_person_id
         RETURNING *`,
        [params.id, params.personId, primaryParentId, associated_spouse_person_id]
      )

      await client.query('COMMIT')
      return NextResponse.json({ association: assocRes.rows[0] })
    } catch (e) {
      await client.query('ROLLBACK')
      throw e
    } finally {
      client.release()
    }
  } catch (err) {
    return handlePermissionError(err)
  }
}
