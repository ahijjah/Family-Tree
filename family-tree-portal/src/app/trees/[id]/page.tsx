import { getSession } from '@/lib/session'
import { getMembership } from '@/lib/permissions'
import { pool } from '@/lib/db'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import TreeViewClient from '@/components/tree/TreeViewClient'
import { RoleBadge } from '@/components/ui/Badge'
import LogoutButton from '@/components/auth/LogoutButton'

export default async function TreePage({ params }: { params: { id: string } }) {
  const session = await getSession()
  if (!session) redirect(`/auth/login?redirect=/trees/${params.id}`)

  const [treeRes, membership] = await Promise.all([
    pool.query('SELECT * FROM family_trees WHERE id = $1', [params.id]),
    getMembership(params.id, session.userId),
  ])
  const tree = treeRes.rows[0]
  if (!tree || !membership) redirect('/dashboard')

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <header className="bg-white border-b px-4 sm:px-6 py-3 shrink-0">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Link href="/dashboard" className="text-gray-400 hover:text-gray-600 shrink-0">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
            </Link>
            <h1 className="text-base font-bold text-gray-900 truncate">{tree.name}</h1>
            <RoleBadge role={membership.role} />
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Link href={`/trees/${params.id}/members`} className="text-xs text-gray-500 hover:text-gray-900 px-2 py-1 rounded hover:bg-gray-100">Members</Link>
            {['super_admin', 'admin'].includes(membership.role) && (
              <Link href={`/trees/${params.id}/approvals`} className="text-xs text-gray-500 hover:text-gray-900 px-2 py-1 rounded hover:bg-gray-100">Approvals</Link>
            )}
            <LogoutButton />
          </div>
        </div>
      </header>

      <main className="flex-1 overflow-auto">
        <TreeViewClient
          treeId={params.id}
          role={membership.role}
          lineageMode={tree.lineage_mode}
        />
      </main>
    </div>
  )
}
