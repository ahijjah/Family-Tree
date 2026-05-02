import { NextRequest, NextResponse } from 'next/server'
import { pool } from '@/lib/db'
import { getSession } from '@/lib/session'
import { assertMember, isContributor, handlePermissionError } from '@/lib/permissions'
import { assertCanHaveChildren } from '@/lib/tree-logic'
import { apiError } from '@/lib/errors'

export async function POST(req: NextRequest, { params }: { params: { id: string; personId: string } }) {
  const session = await getSession()
  if (!session) return apiError(401, 'Not authenticated')
  try {
    const membership = await assertMember(params.id, session.userId)
    const body = await req.json()
    const { full_name, gender, birth_year, death_year, associated_spouse_person_id } = body

    if (!full_name || typeof full_name !== 'string' || full_name.trim().length === 0) {
      return apiError(400, 'full_name is required')
    }
    if (!['male', 'female'].includes(gender)) {
      return apiError(400, 'gender must be male or female')
    }

    if (isContributor(membership)) {
      const { rows } = await pool.query(
        `INSERT INTO pending_changes (tree_id, submitted_by, action_type, payload_json)
         VALUES ($1, $2, 'add_child', $3) RETURNING id`,
        [params.id, session.userId, JSON.stringify({ parentId: params.personId, full_name: full_name.trim(), gender, birth_year: birth_year || null, death_year: death_year || null, associated_spouse_person_id: associated_spouse_person_id || null })]
      )
      return NextResponse.json({ pending: true, changeId: rows[0].id, message: 'Change submitted for review' }, { status: 202 })
    }

    const client = await pool.connect()
    try {
      await client.query('BEGIN')

      // Verify parent exists in this tree
      const parentRes = await client.query(
        'SELECT id FROM persons WHERE id = $1 AND tree_id = $2',
        [params.personId, params.id]
      )
      if (!parentRes.rows[0]) {
        await client.query('ROLLBACK')
        return apiError(404, 'Parent person not found in this tree')
      }

      await assertCanHaveChildren(client, params.id, params.personId)

      // If an associated spouse is provided, validate it is a real spouse of the primary parent.
      if (associated_spouse_person_id) {
        const spouseCheck = await client.query(
          `SELECT id FROM spouse_links
           WHERE tree_id = $1
             AND (
               (person_id = $2 AND spouse_person_id = $3)
               OR (person_id = $3 AND spouse_person_id = $2)
             )`,
          [params.id, params.personId, associated_spouse_person_id]
        )
        if (!spouseCheck.rows[0]) {
          await client.query('ROLLBACK')
          return apiError(400, 'associated_spouse_person_id is not a valid spouse of the primary parent')
        }
      }

      const personRes = await client.query(
        'INSERT INTO persons (tree_id, full_name, gender, birth_year, death_year) VALUES ($1, $2, $3, $4, $5) RETURNING *',
        [params.id, full_name.trim(), gender, birth_year || null, death_year || null]
      )
      const child = personRes.rows[0]

      const linkRes = await client.query(
        'INSERT INTO primary_parent_links (tree_id, child_person_id, primary_parent_person_id) VALUES ($1, $2, $3) RETURNING *',
        [params.id, child.id, params.personId]
      )

      let childSpouseAssociation = null
      if (associated_spouse_person_id) {
        const assocRes = await client.query(
          `INSERT INTO child_spouse_associations
             (tree_id, child_person_id, primary_parent_person_id, associated_spouse_person_id)
           VALUES ($1, $2, $3, $4)
           ON CONFLICT ON CONSTRAINT child_spouse_assoc_unique_child DO NOTHING
           RETURNING *`,
          [params.id, child.id, params.personId, associated_spouse_person_id]
        )
        childSpouseAssociation = assocRes.rows[0] ?? null
      }

      await client.query('COMMIT')
      return NextResponse.json({ person: child, parentLink: linkRes.rows[0], childSpouseAssociation }, { status: 201 })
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
