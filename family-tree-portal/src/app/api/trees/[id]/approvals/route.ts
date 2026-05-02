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
    assertRole(membership, 'admin')
    const { rows } = await pool.query(
      `SELECT pc.*, u.email as submitter_email
       FROM pending_changes pc
       JOIN users u ON u.id = pc.submitted_by
       WHERE pc.tree_id = $1 AND pc.status = 'pending'
       ORDER BY pc.created_at ASC`,
      [params.id]
    )
    return NextResponse.json({ changes: rows })
  } catch (err) {
    return handlePermissionError(err)
  }
}
