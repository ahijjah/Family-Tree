import { NextRequest, NextResponse } from 'next/server'
import { pool } from '@/lib/db'
import { getSession } from '@/lib/session'
import { assertMember, assertRole, handlePermissionError } from '@/lib/permissions'
import { apiError } from '@/lib/errors'

export async function PATCH(req: NextRequest, { params }: { params: { id: string; userId: string } }) {
  const session = await getSession()
  if (!session) return apiError(401, 'Not authenticated')
  try {
    const membership = await assertMember(params.id, session.userId)
    assertRole(membership, 'super_admin')
    const body = await req.json()
    const { role } = body
    const validRoles = ['super_admin', 'admin', 'editor', 'contributor', 'viewer']
    if (!validRoles.includes(role)) return apiError(400, 'Invalid role')

    const { rowCount } = await pool.query(
      'UPDATE tree_memberships SET role = $1::tree_role WHERE tree_id = $2 AND user_id = $3',
      [role, params.id, params.userId]
    )
    if (rowCount === 0) return apiError(404, 'Member not found')
    return NextResponse.json({ ok: true })
  } catch (err) {
    return handlePermissionError(err)
  }
}

export async function DELETE(_req: NextRequest, { params }: { params: { id: string; userId: string } }) {
  const session = await getSession()
  if (!session) return apiError(401, 'Not authenticated')
  try {
    const membership = await assertMember(params.id, session.userId)
    const isSelf = session.userId === params.userId
    if (!isSelf) assertRole(membership, 'super_admin')

    const { rowCount } = await pool.query(
      'DELETE FROM tree_memberships WHERE tree_id = $1 AND user_id = $2',
      [params.id, params.userId]
    )
    if (rowCount === 0) return apiError(404, 'Member not found')
    return NextResponse.json({ ok: true })
  } catch (err) {
    return handlePermissionError(err)
  }
}
