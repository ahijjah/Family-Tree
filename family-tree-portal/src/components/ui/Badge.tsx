type Role = 'super_admin' | 'admin' | 'editor' | 'contributor' | 'viewer'

const roleColors: Record<Role, string> = {
  super_admin: 'bg-purple-100 text-purple-800',
  admin: 'bg-blue-100 text-blue-800',
  editor: 'bg-green-100 text-green-800',
  contributor: 'bg-yellow-100 text-yellow-800',
  viewer: 'bg-gray-100 text-gray-700',
}

const roleLabels: Record<Role, string> = {
  super_admin: 'Super Admin',
  admin: 'Admin',
  editor: 'Editor',
  contributor: 'Contributor',
  viewer: 'Viewer',
}

export function RoleBadge({ role }: { role: string }) {
  const r = role as Role
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${roleColors[r] ?? 'bg-gray-100 text-gray-700'}`}>
      {roleLabels[r] ?? role}
    </span>
  )
}

export function LineageBadge({ mode }: { mode: string }) {
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${mode === 'male_line' ? 'bg-blue-100 text-blue-800' : 'bg-teal-100 text-teal-800'}`}>
      {mode === 'male_line' ? 'Male-line' : 'Inclusive'}
    </span>
  )
}
