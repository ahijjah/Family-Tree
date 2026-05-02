import { getSession } from '@/lib/session'
import { getMembership } from '@/lib/permissions'
import { pool } from '@/lib/db'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import MembersClient from '@/components/members/MembersClient'

export default async function MembersPage({ params }: { params: { id: string } }) {
  const session = await getSession()
  if (!session) redirect(`/auth/login?redirect=/trees/${params.id}/members`)

  const membership = await getMembership(params.id, session.userId)
  if (!membership) redirect('/dashboard')

  const [treeRes, membersRes] = await Promise.all([
    pool.query('SELECT name FROM family_trees WHERE id = $1', [params.id]),
    pool.query(
      `SELECT tm.id, tm.role, tm.joined_at, u.id as user_id, u.email
       FROM tree_memberships tm JOIN users u ON u.id = tm.user_id
       WHERE tm.tree_id = $1 ORDER BY tm.joined_at`,
      [params.id]
    ),
  ])

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b px-4 sm:px-6 py-4">
        <div className="max-w-2xl mx-auto flex items-center gap-3">
          <Link href={`/trees/${params.id}`} className="text-gray-400 hover:text-gray-600">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
          </Link>
          <h1 className="text-base font-bold text-gray-900">{treeRes.rows[0]?.name} — Members</h1>
        </div>
      </header>
      <main className="max-w-2xl mx-auto px-4 sm:px-6 py-8">
        <MembersClient
          treeId={params.id}
          initialMembers={membersRes.rows}
          currentRole={membership.role}
          currentUserId={session.userId}
        />
      </main>
    </div>
  )
}
