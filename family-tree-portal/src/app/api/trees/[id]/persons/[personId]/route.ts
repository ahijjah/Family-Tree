import { NextRequest, NextResponse } from 'next/server'
import { pool } from '@/lib/db'
import { getSession } from '@/lib/session'
import { assertMember, assertRole, isContributor, handlePermissionError } from '@/lib/permissions'
import { logActivity } from '@/lib/activity'
import { apiError } from '@/lib/errors'

export async function GET(_req: NextRequest, { params }: { params: { id: string; personId: string } }) {
  const session = await getSession()
  if (!session) return apiError(401, 'Not authenticated')
  try {
    await assertMember(params.id, session.userId)
    const { rows } = await pool.query(
      'SELECT * FROM persons WHERE id = $1 AND tree_id = $2 AND deleted_at IS NULL',
      [params.personId, params.id]
    )
    if (!rows[0]) return apiError(404, 'Person not found')
    return NextResponse.json({ person: rows[0] })
  } catch (err) {
    return handlePermissionError(err)
  }
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string; personId: string } }) {
  const session = await getSession()
  if (!session) return apiError(401, 'Not authenticated')
  try {
    const membership = await assertMember(params.id, session.userId)
    const body = await req.json()
    const { full_name, gender, birth_year, death_year } = body

    if (gender && !['male', 'female'].includes(gender)) {
      return apiError(400, 'gender must be male or female')
    }

    const existing = await pool.query(
      'SELECT * FROM persons WHERE id = $1 AND tree_id = $2 AND deleted_at IS NULL',
      [params.personId, params.id]
    )
    if (!existing.rows[0]) return apiError(404, 'Person not found')
    const old = existing.rows[0]

    if (isContributor(membership)) {
      const { rows } = await pool.query(
        `INSERT INTO pending_changes (tree_id, submitted_by, action_type, payload_json, old_data_json, affected_person_id)
         VALUES ($1, $2, 'edit_person', $3, $4, $5) RETURNING id`,
        [
          params.id,
          session.userId,
          JSON.stringify({ personId: params.personId, full_name, gender, birth_year, death_year }),
          JSON.stringify({ full_name: old.full_name, gender: old.gender, birth_year: old.birth_year, death_year: old.death_year }),
          params.personId,
        ]
      )
      return NextResponse.json({ pending: true, changeId: rows[0].id, message: 'Change submitted for review' }, { status: 202 })
    }

    const client = await pool.connect()
    try {
      await client.query('BEGIN')
      const { rows } = await client.query(
        `UPDATE persons SET
          full_name  = COALESCE($1, full_name),
          gender     = COALESCE($2::gender_type, gender),
          birth_year = COALESCE($3, birth_year),
          death_year = COALESCE($4, death_year)
         WHERE id = $5 AND tree_id = $6 RETURNING *`,
        [full_name?.trim() || null, gender || null, birth_year ?? null, death_year ?? null, params.personId, params.id]
      )
      await logActivity(client, {
        treeId: params.id, actorId: session.userId,
        action: 'edit_person', targetType: 'person', targetId: params.personId,
        detail: { before: { full_name: old.full_name, gender: old.gender, birth_year: old.birth_year, death_year: old.death_year }, after: { full_name, gender, birth_year, death_year } },
      })
      await client.query('COMMIT')
      return NextResponse.json({ person: rows[0] })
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

export async function DELETE(_req: NextRequest, { params }: { params: { id: string; personId: string } }) {
  const session = await getSession()
  if (!session) return apiError(401, 'Not authenticated')
  try {
    const membership = await assertMember(params.id, session.userId)

    const existing = await pool.query(
      'SELECT * FROM persons WHERE id = $1 AND tree_id = $2 AND deleted_at IS NULL',
      [params.personId, params.id]
    )
    if (!existing.rows[0]) return apiError(404, 'Person not found')
    const old = existing.rows[0]

    if (isContributor(membership)) {
      const { rows } = await pool.query(
        `INSERT INTO pending_changes (tree_id, submitted_by, action_type, payload_json, old_data_json, affected_person_id)
         VALUES ($1, $2, 'delete_person', $3, $4, $5) RETURNING id`,
        [
          params.id,
          session.userId,
          JSON.stringify({ personId: params.personId }),
          JSON.stringify({ full_name: old.full_name, gender: old.gender, birth_year: old.birth_year, death_year: old.death_year }),
          params.personId,
        ]
      )
      return NextResponse.json({ pending: true, changeId: rows[0].id, message: 'Deletion request submitted for review' }, { status: 202 })
    }

    assertRole(membership, 'editor')

    const client = await pool.connect()
    try {
      await client.query('BEGIN')
      await client.query(
        'UPDATE persons SET deleted_at = NOW() WHERE id = $1 AND tree_id = $2',
        [params.personId, params.id]
      )
      await logActivity(client, {
        treeId: params.id, actorId: session.userId,
        action: 'delete_person', targetType: 'person', targetId: params.personId,
        detail: { full_name: old.full_name },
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
