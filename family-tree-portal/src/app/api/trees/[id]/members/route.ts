import { NextRequest, NextResponse } from 'next/server'
import { pool } from '@/lib/db'
import { getSession } from '@/lib/session'
import { assertMember, handlePermissionError } from '@/lib/permissions'
import { apiError } from '@/lib/errors'

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const session = await getSession()
  if (!session) return apiError(401, 'Not authenticated')
  try {
    await assertMember(params.id, session.userId)
    const { rows } = await pool.query(
      `SELECT tm.id, tm.role, tm.joined_at, u.id as user_id, u.email
       FROM tree_memberships tm
       JOIN users u ON u.id = tm.user_id
       WHERE tm.tree_id = $1
       ORDER BY tm.joined_at`,
      [params.id]
    )
    return NextResponse.json({ members: rows })
  } catch (err) {
    return handlePermissionError(err)
  }
}
