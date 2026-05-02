import { getSession } from '@/lib/session'
import { getMembership } from '@/lib/permissions'
import { pool } from '@/lib/db'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import ApprovalsClient from '@/components/approvals/ApprovalsClient'

export default async function ApprovalsPage({ params }: { params: { id: string } }) {
  const session = await getSession()
  if (!session) redirect(`/auth/login?redirect=/trees/${params.id}/approvals`)

  const membership = await getMembership(params.id, session.userId)
  if (!membership || !['super_admin', 'admin', 'editor'].includes(membership.role)) redirect(`/trees/${params.id}`)

  const [treeRes, changesRes] = await Promise.all([
    pool.query('SELECT name FROM family_trees WHERE id = $1', [params.id]),
    pool.query(
      `SELECT pc.*, u.email as submitter_email
       FROM pending_changes pc JOIN users u ON u.id = pc.submitted_by
       WHERE pc.tree_id = $1 AND pc.status = 'pending' ORDER BY pc.created_at ASC`,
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
          <h1 className="text-base font-bold text-gray-900">{treeRes.rows[0]?.name} — Approvals</h1>
        </div>
      </header>
      <main className="max-w-2xl mx-auto px-4 sm:px-6 py-8">
        <ApprovalsClient treeId={params.id} initialChanges={changesRes.rows} />
      </main>
    </div>
  )
}
