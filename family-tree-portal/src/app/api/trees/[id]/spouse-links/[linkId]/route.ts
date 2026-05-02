import { NextRequest, NextResponse } from 'next/server'
import { pool } from '@/lib/db'
import { getSession } from '@/lib/session'
import { assertMember, assertRole, isContributor, handlePermissionError } from '@/lib/permissions'
import { logActivity } from '@/lib/activity'
import { apiError } from '@/lib/errors'

export async function DELETE(_req: NextRequest, { params }: { params: { id: string; linkId: string } }) {
  const session = await getSession()
  if (!session) return apiError(401, 'Not authenticated')
  try {
    const membership = await assertMember(params.id, session.userId)

    const existing = await pool.query(
      'SELECT * FROM spouse_links WHERE id = $1 AND tree_id = $2 AND deleted_at IS NULL',
      [params.linkId, params.id]
    )
    if (!existing.rows[0]) return apiError(404, 'Spouse link not found')
    const link = existing.rows[0]

    if (isContributor(membership)) {
      const { rows } = await pool.query(
        `INSERT INTO pending_changes (tree_id, submitted_by, action_type, payload_json, old_data_json)
         VALUES ($1, $2, 'delete_spouse_link', $3, $4) RETURNING id`,
        [
          params.id,
          session.userId,
          JSON.stringify({ linkId: params.linkId }),
          JSON.stringify({ person_id: link.person_id, spouse_person_id: link.spouse_person_id }),
        ]
      )
      return NextResponse.json({ pending: true, changeId: rows[0].id, message: 'Deletion request submitted for review' }, { status: 202 })
    }

    assertRole(membership, 'editor')

    const client = await pool.connect()
    try {
      await client.query('BEGIN')
      await client.query(
        'UPDATE spouse_links SET deleted_at = NOW() WHERE id = $1 AND tree_id = $2',
        [params.linkId, params.id]
      )
      await logActivity(client, {
        treeId: params.id, actorId: session.userId,
        action: 'delete_spouse_link', targetType: 'spouse_link', targetId: params.linkId,
        detail: { person_id: link.person_id, spouse_person_id: link.spouse_person_id },
      })
      await client.query('COMMIT')
      return NextResponse.json({ ok: true })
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
