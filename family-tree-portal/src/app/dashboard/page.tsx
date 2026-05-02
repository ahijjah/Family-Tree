import { pool } from '@/lib/db'
import { getSession } from '@/lib/session'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import TreeCard from '@/components/dashboard/TreeCard'
import EmptyState from '@/components/dashboard/EmptyState'
import LogoutButton from '@/components/auth/LogoutButton'

async function getTrees(userId: string) {
  const { rows } = await pool.query(
    `SELECT ft.*, tm.role
     FROM family_trees ft
     JOIN tree_memberships tm ON tm.tree_id = ft.id AND tm.user_id = $1
     ORDER BY ft.created_at DESC`,
    [userId]
  )
  return rows
}

async function getUser(userId: string) {
  const { rows } = await pool.query('SELECT email FROM users WHERE id = $1', [userId])
  return rows[0]
}

export default async function DashboardPage() {
  const session = await getSession()
  if (!session) redirect('/auth/login')
  const [trees, user] = await Promise.all([getTrees(session.userId), getUser(session.userId)])

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b px-4 sm:px-6 py-4">
        <div className="max-w-5xl mx-auto flex items-center justify-between">
          <Link href="/dashboard" className="text-base font-bold text-indigo-700">Family Tree Portal</Link>
          <div className="flex items-center gap-3">
            <span className="text-sm text-gray-500 hidden sm:block">{user?.email}</span>
            <LogoutButton />
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-8">
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-xl font-bold text-gray-900">My Trees</h1>
          <Link href="/trees/new" className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            New tree
          </Link>
        </div>

        {trees.length === 0 ? (
          <EmptyState />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {trees.map((tree: any) => <TreeCard key={tree.id} tree={tree} />)}
          </div>
        )}
      </main>
    </div>
  )
}
