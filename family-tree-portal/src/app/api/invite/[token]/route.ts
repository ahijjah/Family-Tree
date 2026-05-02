import { NextRequest, NextResponse } from 'next/server'
import { pool } from '@/lib/db'
import { getSession } from '@/lib/session'
import { apiError } from '@/lib/errors'

export async function GET(_req: NextRequest, { params }: { params: { token: string } }) {
  const { rows } = await pool.query(
    `SELECT
       i.*,
       ft.name  AS tree_name,
       u.email  AS invited_by_email
     FROM invitations i
     JOIN family_trees ft ON ft.id = i.tree_id
     LEFT JOIN users u    ON u.id  = i.invited_by_user_id
     WHERE i.invite_token = $1`,
    [params.token]
  )

  if (!rows[0]) return apiError(404, 'Invitation not found')

  const inv = rows[0]

  // Check expiry
  if (inv.expires_at && new Date(inv.expires_at) < new Date()) {
    return apiError(410, 'Invitation has expired')
  }

  return NextResponse.json({
    invitation: {
      id:               inv.id,
      tree_id:          inv.tree_id,
      tree_name:        inv.tree_name,
      invited_email:    inv.invited_email,
      invited_by_email: inv.invited_by_email,
      role_to_assign:   inv.role_to_assign,
      status:           inv.status,
      expires_at:       inv.expires_at,
    }
  })
}

export async function POST(_req: NextRequest, { params }: { params: { token: string } }) {
  const session = await getSession()
  if (!session) return apiError(401, 'Not authenticated')

  const client = await pool.connect()
  try {
    await client.query('BEGIN')

    // Lock the invitation row so concurrent accepts don't duplicate membership
    const invRes = await client.query(
      `SELECT * FROM invitations WHERE invite_token = $1 FOR UPDATE`,
      [params.token]
    )
    const inv = invRes.rows[0]

    if (!inv) {
      await client.query('ROLLBACK')
      return apiError(404, 'Invitation not found')
    }

    // Check expiry before anything else
    if (inv.expires_at && new Date(inv.expires_at) < new Date()) {
      await client.query('ROLLBACK')
      return apiError(410, 'Invitation has expired')
    }

    // If already accepted, check if current user is already a member — if so, just redirect them
    if (inv.status === 'accepted') {
      const memberCheck = await client.query(
        'SELECT id FROM tree_memberships WHERE tree_id = $1 AND user_id = $2',
        [inv.tree_id, session.userId]
      )
      await client.query('ROLLBACK')
      if (memberCheck.rows[0]) {
        // Current user is already a member — treat as success, redirect to tree
        return NextResponse.json({ ok: true, treeId: inv.tree_id, alreadyMember: true })
      }
      return apiError(409, 'This invitation has already been used by another user')
    }

    // Insert or update membership — if already a member keep existing role (do nothing on conflict)
    await client.query(
      `INSERT INTO tree_memberships (tree_id, user_id, role)
       VALUES ($1, $2, $3)
       ON CONFLICT (tree_id, user_id) DO NOTHING`,
      [inv.tree_id, session.userId, inv.role_to_assign]
    )

    // Mark invitation as accepted
    await client.query(
      `UPDATE invitations
       SET status = 'accepted', accepted_by_user_id = $1, accepted_at = NOW()
       WHERE id = $2`,
      [session.userId, inv.id]
    )

    await client.query('COMMIT')
    return NextResponse.json({ ok: true, treeId: inv.tree_id })
  } catch (e) {
    await client.query('ROLLBACK')
    console.error('Accept invite error:', e)
    return apiError(500, 'Failed to accept invitation')
  } finally {
    client.release()
  }
}
