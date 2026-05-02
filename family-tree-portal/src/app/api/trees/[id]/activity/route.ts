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
    assertRole(membership, 'editor')
    const { rows } = await pool.query(
      `SELECT al.*, u.email as actor_email
       FROM activity_logs al
       JOIN users u ON u.id = al.actor_id
       WHERE al.tree_id = $1
       ORDER BY al.created_at DESC
       LIMIT 100`,
      [params.id]
    )
    return NextResponse.json({ logs: rows })
  } catch (err) {
    return handlePermissionError(err)
  }
}
