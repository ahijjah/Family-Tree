import { NextRequest, NextResponse } from 'next/server'
import { pool } from '@/lib/db'
import { getSession } from '@/lib/session'
import { assertMember, assertRole, handlePermissionError } from '@/lib/permissions'
import { apiError } from '@/lib/errors'
import { randomBytes } from 'crypto'

// Roles that can be assigned via invitation — super_admin is excluded intentionally.
const ASSIGNABLE_ROLES = ['admin', 'editor', 'contributor', 'viewer'] as const

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const session = await getSession()
  if (!session) return apiError(401, 'Not authenticated')
  try {
    const membership = await assertMember(params.id, session.userId)
    assertRole(membership, 'admin')

    const body = await req.json()
    const { invited_email, role_to_assign } = body

    // invited_email is optional — a link-only invite is valid
    if (invited_email !== undefined && invited_email !== null && invited_email !== '') {
      if (typeof invited_email !== 'string' || !invited_email.includes('@')) {
        return apiError(400, 'invited_email must be a valid email address')
      }
    }

    if (!ASSIGNABLE_ROLES.includes(role_to_assign)) {
      return apiError(400, `role_to_assign must be one of: ${ASSIGNABLE_ROLES.join(', ')}`)
    }

    // If email provided, verify the person is not already a member
    if (invited_email) {
      const existing = await pool.query(
        `SELECT tm.id FROM tree_memberships tm
         JOIN users u ON u.id = tm.user_id
         WHERE tm.tree_id = $1 AND LOWER(u.email) = LOWER($2)`,
        [params.id, invited_email]
      )
      if (existing.rows.length > 0) {
        return apiError(409, 'This user is already a member of the tree')
      }
    }

    const invite_token = randomBytes(32).toString('hex')
    const emailValue = invited_email?.toLowerCase() || null

    const { rows } = await pool.query(
      `INSERT INTO invitations (tree_id, invited_email, invited_by_user_id, role_to_assign, invite_token)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [params.id, emailValue, session.userId, role_to_assign, invite_token]
    )

    const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000'
    return NextResponse.json({
      invitation: rows[0],
      invite_link: `${appUrl}/invite/${invite_token}`,
    }, { status: 201 })
  } catch (err) {
    return handlePermissionError(err)
  }
}
