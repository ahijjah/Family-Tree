import Link from 'next/link'
import { RoleBadge, LineageBadge } from '@/components/ui/Badge'

interface TreeCardProps {
  tree: {
    id: string
    name: string
    lineage_mode: string
    role: string
    created_at: string
  }
}

export default function TreeCard({ tree }: TreeCardProps) {
  return (
    <Link href={`/trees/${tree.id}`} className="block bg-white rounded-xl border shadow-sm hover:shadow-md transition-shadow p-5">
      <div className="flex items-start justify-between gap-2 mb-3">
        <h3 className="font-semibold text-gray-900 truncate">{tree.name}</h3>
        <RoleBadge role={tree.role} />
      </div>
      <div className="flex items-center gap-2">
        <LineageBadge mode={tree.lineage_mode} />
        <span className="text-xs text-gray-400">
          {new Date(tree.created_at).toLocaleDateString()}
        </span>
      </div>
    </Link>
  )
}
