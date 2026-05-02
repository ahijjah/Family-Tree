import { NextRequest, NextResponse } from 'next/server'
import { pool } from '@/lib/db'
import { getSession } from '@/lib/session'
import { assertMember, assertRole, handlePermissionError } from '@/lib/permissions'
import { assertCanHaveChildren, canonicalSpousePair } from '@/lib/tree-logic'
import { logActivity } from '@/lib/activity'
import { apiError } from '@/lib/errors'

export async function PATCH(req: NextRequest, { params }: { params: { id: string; changeId: string } }) {
  const session = await getSession()
  if (!session) return apiError(401, 'Not authenticated')
  try {
    const membership = await assertMember(params.id, session.userId)
    assertRole(membership, 'admin')
    const body = await req.json()
    const { decision, rejection_reason } = body
    if (!['approved', 'rejected'].includes(decision)) {
      return apiError(400, 'decision must be approved or rejected')
    }
    if (decision === 'rejected' && rejection_reason && typeof rejection_reason !== 'string') {
      return apiError(400, 'rejection_reason must be a string')
    }

    const client = await pool.connect()
    try {
      await client.query('BEGIN')
      const changeRes = await client.query(
        `SELECT * FROM pending_changes WHERE id = $1 AND tree_id = $2 AND status = 'pending' FOR UPDATE`,
        [params.changeId, params.id]
      )
      const change = changeRes.rows[0]
      if (!change) {
        await client.query('ROLLBACK')
        return apiError(404, 'Pending change not found')
      }

      if (decision === 'approved') {
        const payload = change.payload_json
        switch (change.action_type) {
          case 'add_person': {
            await client.query(
              'INSERT INTO persons (tree_id, full_name, gender, birth_year, death_year) VALUES ($1, $2, $3, $4, $5)',
              [params.id, payload.full_name, payload.gender, payload.birth_year, payload.death_year]
            )
            break
          }
          case 'edit_person': {
            await client.query(
              `UPDATE persons SET
                full_name  = COALESCE($1, full_name),
                gender     = COALESCE($2::gender_type, gender),
                birth_year = COALESCE($3, birth_year),
                death_year = COALESCE($4, death_year)
               WHERE id = $5 AND tree_id = $6 AND deleted_at IS NULL`,
              [payload.full_name ?? null, payload.gender ?? null, payload.birth_year ?? null, payload.death_year ?? null, payload.personId, params.id]
            )
            break
          }
          case 'add_child': {
            await assertCanHaveChildren(client, params.id, payload.parentId as string)
            const pr = await client.query(
              'INSERT INTO persons (tree_id, full_name, gender, birth_year, death_year) VALUES ($1, $2, $3, $4, $5) RETURNING id',
              [params.id, payload.full_name, payload.gender, payload.birth_year, payload.death_year]
            )
            await client.query(
              'INSERT INTO primary_parent_links (tree_id, child_person_id, primary_parent_person_id) VALUES ($1, $2, $3)',
              [params.id, pr.rows[0].id, payload.parentId]
            )
            if (payload.associated_spouse_person_id) {
              await client.query(
                `INSERT INTO child_spouse_associations (tree_id, child_person_id, primary_parent_person_id, associated_spouse_person_id)
                 VALUES ($1, $2, $3, $4)
                 ON CONFLICT ON CONSTRAINT child_spouse_assoc_unique_child DO UPDATE SET
                   primary_parent_person_id = EXCLUDED.primary_parent_person_id,
                   associated_spouse_person_id = EXCLUDED.associated_spouse_person_id`,
                [params.id, pr.rows[0].id, payload.parentId, payload.associated_spouse_person_id]
              )
            }
            break
          }
          case 'add_spouse': {
            let spouseId = payload.spousePersonId as string
            if (payload.create_new) {
              const sr = await client.query(
                'INSERT INTO persons (tree_id, full_name, gender, birth_year, death_year, is_spine_member) VALUES ($1, $2, $3, $4, $5, FALSE) RETURNING id',
                [params.id, payload.full_name, payload.gender, payload.birth_year, payload.death_year]
              )
              spouseId = sr.rows[0].id
            }
            const [lo, hi] = canonicalSpousePair(payload.personId as string ?? payload.parentId as string, spouseId)
            await client.query(
              `INSERT INTO spouse_links (tree_id, person_id, spouse_person_id)
               VALUES ($1, $2, $3) ON CONFLICT DO NOTHING`,
              [params.id, lo, hi]
            )
            break
          }
          case 'delete_person': {
            await client.query(
              'UPDATE persons SET deleted_at = NOW() WHERE id = $1 AND tree_id = $2',
              [payload.personId, params.id]
            )
            break
          }
          case 'delete_spouse_link': {
            await client.query(
              'UPDATE spouse_links SET deleted_at = NOW() WHERE id = $1 AND tree_id = $2',
              [payload.linkId, params.id]
            )
            break
          }
          case 'update_spouse_association': {
            if (payload.associated_spouse_person_id) {
              await client.query(
                `INSERT INTO child_spouse_associations (tree_id, child_person_id, primary_parent_person_id, associated_spouse_person_id)
                 VALUES ($1, $2, $3, $4)
                 ON CONFLICT ON CONSTRAINT child_spouse_assoc_unique_child DO UPDATE SET
                   primary_parent_person_id = EXCLUDED.primary_parent_person_id,
                   associated_spouse_person_id = EXCLUDED.associated_spouse_person_id`,
                [params.id, payload.personId, payload.primaryParentId, payload.associated_spouse_person_id]
              )
            } else {
              await client.query(
                'DELETE FROM child_spouse_associations WHERE child_person_id = $1 AND tree_id = $2',
                [payload.personId, params.id]
              )
            }
            break
          }
        }
      }

      await client.query(
        `UPDATE pending_changes SET status = $1, reviewed_by = $2, reviewed_at = NOW(), rejection_reason = $3 WHERE id = $4`,
        [decision, session.userId, rejection_reason ?? null, params.changeId]
      )
      await logActivity(client, {
        treeId: params.id, actorId: session.userId,
        action: decision === 'approved' ? 'approve_change' : 'reject_change',
        targetType: 'pending_change', targetId: params.changeId,
        detail: { action_type: change.action_type, rejection_reason: rejection_reason ?? null },
      })
      await client.query('COMMIT')
      return NextResponse.json({ ok: true, decision })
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
