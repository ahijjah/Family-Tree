import { getSession } from '@/lib/session'
import { getMembership } from '@/lib/permissions'
import { redirect, notFound } from 'next/navigation'
import { pool } from '@/lib/db'

export default async function TreeLayout({
  children,
  params,
}: {
  children: React.ReactNode
  params: { id: string }
}) {
  const session = await getSession()
  if (!session) redirect(`/auth/login?redirect=/trees/${params.id}`)

  const { rows } = await pool.query('SELECT * FROM family_trees WHERE id = $1', [params.id])
  if (!rows[0]) notFound()

  const membership = await getMembership(params.id, session.userId)
  if (!membership) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-xl font-semibold text-gray-900">Access denied</h2>
          <p className="text-gray-500 mt-2">You are not a member of this tree.</p>
        </div>
      </div>
    )
  }

  return <>{children}</>
}
