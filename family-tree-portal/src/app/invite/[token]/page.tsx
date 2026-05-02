import { getSession } from '@/lib/session'
import { pool } from '@/lib/db'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import AcceptInviteButton from '@/components/invite/AcceptInviteButton'
import { RoleBadge } from '@/components/ui/Badge'

interface InvitationData {
  id: string
  tree_id: string
  tree_name: string
  invited_email: string | null
  invited_by_email: string | null
  role_to_assign: string
  status: string
  expires_at: string | null
}

async function loadInvitation(token: string): Promise<
  | { state: 'not_found' }
  | { state: 'expired' }
  | { state: 'accepted'; tree_id: string }
  | { state: 'pending'; inv: InvitationData }
> {
  const { rows } = await pool.query(
    `SELECT i.*, ft.name AS tree_name, u.email AS invited_by_email
     FROM invitations i
     JOIN family_trees ft ON ft.id = i.tree_id
     LEFT JOIN users u    ON u.id  = i.invited_by_user_id
     WHERE i.invite_token = $1`,
    [token]
  )
  if (!rows[0]) return { state: 'not_found' }

  const row = rows[0]

  if (row.expires_at && new Date(row.expires_at) < new Date()) {
    return { state: 'expired' }
  }

  if (row.status === 'accepted') {
    return { state: 'accepted', tree_id: row.tree_id }
  }

  return {
    state: 'pending',
    inv: {
      id: row.id,
      tree_id: row.tree_id,
      tree_name: row.tree_name,
      invited_email: row.invited_email,
      invited_by_email: row.invited_by_email,
      role_to_assign: row.role_to_assign,
      status: row.status,
      expires_at: row.expires_at,
    },
  }
}

export default async function InvitePage({ params }: { params: { token: string } }) {
  const result = await loadInvitation(params.token)

  // ── Invalid token ───────────────────────────────────────────────
  if (result.state === 'not_found') {
    return (
      <Shell>
        <div className="text-center">
          <div className="text-3xl mb-3">⚠️</div>
          <h2 className="text-xl font-semibold text-gray-900">Invalid invitation</h2>
          <p className="text-gray-500 mt-2 text-sm">This invitation link is invalid or does not exist.</p>
          <Link href="/dashboard" className="mt-5 inline-block text-indigo-600 hover:underline text-sm">
            Go to dashboard
          </Link>
        </div>
      </Shell>
    )
  }

  // ── Expired ─────────────────────────────────────────────────────
  if (result.state === 'expired') {
    return (
      <Shell>
        <div className="text-center">
          <div className="text-3xl mb-3">⏰</div>
          <h2 className="text-xl font-semibold text-gray-900">Invitation expired</h2>
          <p className="text-gray-500 mt-2 text-sm">This invitation link has expired. Ask the tree admin to send a new one.</p>
          <Link href="/dashboard" className="mt-5 inline-block text-indigo-600 hover:underline text-sm">
            Go to dashboard
          </Link>
        </div>
      </Shell>
    )
  }

  // ── Already accepted ─────────────────────────────────────────────
  if (result.state === 'accepted') {
    // Check if the current user is already a member — if so, just send them in
    const session = await getSession()
    if (session) {
      const { rows } = await pool.query(
        'SELECT id FROM tree_memberships WHERE tree_id = $1 AND user_id = $2',
        [result.tree_id, session.userId]
      )
      if (rows[0]) {
        redirect(`/trees/${result.tree_id}`)
      }
    }
    return (
      <Shell>
        <div className="text-center">
          <div className="text-3xl mb-3">🔒</div>
          <h2 className="text-xl font-semibold text-gray-900">Invitation already used</h2>
          <p className="text-gray-500 mt-2 text-sm">This invitation link has already been accepted by another user.</p>
          <Link href="/dashboard" className="mt-5 inline-block text-indigo-600 hover:underline text-sm">
            Go to dashboard
          </Link>
        </div>
      </Shell>
    )
  }

  // ── Pending invitation ───────────────────────────────────────────
  const { inv } = result
  const session = await getSession()
  const returnUrl = `/invite/${params.token}`

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4 py-12">
      <div className="w-full max-w-sm bg-white rounded-xl border shadow-sm px-6 py-8">
        <div className="text-center mb-6">
          <div className="text-4xl mb-3">🌳</div>
          <h1 className="text-xl font-bold text-gray-900">You&apos;ve been invited</h1>
          <p className="text-sm text-gray-500 mt-1">to join a family tree</p>
        </div>

        <div className="bg-gray-50 rounded-lg px-4 py-3 mb-6 space-y-2">
          <div className="flex justify-between text-sm">
            <span className="text-gray-500">Tree</span>
            <span className="font-medium text-gray-900">{inv.tree_name}</span>
          </div>
          {inv.invited_by_email && (
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">Invited by</span>
              <span className="font-medium text-gray-900">{inv.invited_by_email}</span>
            </div>
          )}
          <div className="flex justify-between text-sm items-center">
            <span className="text-gray-500">Role</span>
            <RoleBadge role={inv.role_to_assign} />
          </div>
        </div>

        {session ? (
          // Authenticated — show Accept button
          <AcceptInviteButton token={params.token} treeId={inv.tree_id} />
        ) : (
          // Unauthenticated — show inline Login / Sign Up options
          <div className="flex flex-col gap-3">
            <p className="text-sm text-center text-gray-600">
              Please sign in or create an account to join this family tree.
            </p>
            <Link
              href={`/auth/login?redirect=${encodeURIComponent(returnUrl)}`}
              className="w-full text-center px-4 py-2.5 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 transition-colors"
            >
              Sign in
            </Link>
            <Link
              href={`/auth/signup?redirect=${encodeURIComponent(returnUrl)}`}
              className="w-full text-center px-4 py-2.5 rounded-lg border border-gray-300 text-gray-700 text-sm font-medium hover:bg-gray-50 transition-colors"
            >
              Create account
            </Link>
          </div>
        )}
      </div>
    </div>
  )
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
      <div className="w-full max-w-sm bg-white rounded-xl border shadow-sm px-6 py-10">
        {children}
      </div>
    </div>
  )
}
