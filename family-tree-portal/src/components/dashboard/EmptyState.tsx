import Link from 'next/link'

export default function EmptyState() {
  return (
    <div className="text-center py-16 px-4">
      <div className="text-5xl mb-4">🌳</div>
      <h2 className="text-xl font-semibold text-gray-900 mb-2">No trees yet</h2>
      <p className="text-gray-500 mb-6">Create your first family tree to get started.</p>
      <Link href="/trees/new" className="inline-flex items-center px-5 py-2.5 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors">
        Create your first tree
      </Link>
    </div>
  )
}
