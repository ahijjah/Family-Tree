import { NextRequest, NextResponse } from 'next/server'
import { pool } from '@/lib/db'
import { getSession } from '@/lib/session'
import { assertMember, assertRole, handlePermissionError } from '@/lib/permissions'
import { apiError } from '@/lib/errors'

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const session = await getSession()
  if (!session) return apiError(401, 'Not authenticated')
  try {
    const membership = await assertMember(params.id, session.userId)
    const { rows } = await pool.query('SELECT * FROM family_trees WHERE id = $1', [params.id])
    if (!rows[0]) return apiError(404, 'Tree not found')
    return NextResponse.json({ tree: { ...rows[0], role: membership.role } })
  } catch (err) {
    return handlePermissionError(err)
  }
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const session = await getSession()
  if (!session) return apiError(401, 'Not authenticated')
  try {
    const membership = await assertMember(params.id, session.userId)
    assertRole(membership, 'admin')
    const body = await req.json()
    const { name, lineage_mode } = body
    if (lineage_mode && !['inclusive', 'male_line'].includes(lineage_mode)) {
      return apiError(400, 'lineage_mode must be inclusive or male_line')
    }
    const { rows } = await pool.query(
      `UPDATE family_trees SET
        name = COALESCE($1, name),
        lineage_mode = COALESCE($2::lineage_mode, lineage_mode)
       WHERE id = $3 RETURNING *`,
      [name?.trim() || null, lineage_mode || null, params.id]
    )
    return NextResponse.json({ tree: rows[0] })
  } catch (err) {
    return handlePermissionError(err)
  }
}

export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  const session = await getSession()
  if (!session) return apiError(401, 'Not authenticated')
  try {
    const membership = await assertMember(params.id, session.userId)
    assertRole(membership, 'super_admin')
    await pool.query('DELETE FROM family_trees WHERE id = $1', [params.id])
    return NextResponse.json({ ok: true })
  } catch (err) {
    return handlePermissionError(err)
  }
}
