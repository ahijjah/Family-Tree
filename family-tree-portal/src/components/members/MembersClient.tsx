'use client'
import { useState } from 'react'
import { RoleBadge } from '@/components/ui/Badge'
import Button from '@/components/ui/Button'
import InviteModal from './InviteModal'

interface Member {
  id: string
  user_id: string
  email: string
  role: string
  joined_at: string | null
}

interface MembersClientProps {
  treeId: string
  initialMembers: Member[]
  currentRole: string
  currentUserId: string
}

function initials(email: string) {
  return email.split('@')[0].slice(0, 2).toUpperCase()
}

function formatDate(iso: string | null): string {
  if (!iso) return ''
  try {
    return new Date(iso).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
  } catch {
    return ''
  }
}

export default function MembersClient({ treeId, initialMembers, currentRole, currentUserId }: MembersClientProps) {
  const [members, setMembers] = useState(initialMembers)
  const [inviteOpen, setInviteOpen] = useState(false)
  const canManage = currentRole === 'super_admin'
  const canInvite = ['super_admin', 'admin'].includes(currentRole)

  async function changeRole(userId: string, newRole: string) {
    const res = await fetch(`/api/trees/${treeId}/members/${userId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ role: newRole }),
    })
    if (res.ok) {
      setMembers(m => m.map(mem => mem.user_id === userId ? { ...mem, role: newRole } : mem))
    } else {
      const d = await res.json()
      alert(d.error ?? 'Failed to update role')
    }
  }

  async function removeMember(userId: string) {
    if (!confirm('Remove this member?')) return
    const res = await fetch(`/api/trees/${treeId}/members/${userId}`, { method: 'DELETE' })
    if (res.ok) {
      setMembers(m => m.filter(mem => mem.user_id !== userId))
    } else {
      const d = await res.json()
      alert(d.error ?? 'Failed to remove member')
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-semibold text-gray-900">
          {members.length} member{members.length !== 1 ? 's' : ''}
        </h2>
        {canInvite && (
          <Button size="sm" onClick={() => setInviteOpen(true)}>Invite member</Button>
        )}
      </div>

      <div className="bg-white rounded-xl border divide-y">
        {members.map(member => (
          <div key={member.id} className="flex items-center gap-3 px-4 py-3">
            <div className="w-9 h-9 rounded-full bg-indigo-100 text-indigo-700 text-xs font-bold flex items-center justify-center shrink-0">
              {initials(member.email)}
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-sm font-medium text-gray-900 truncate">{member.email}</div>
              {member.joined_at && (
                <div className="text-xs text-gray-400 mt-0.5">Joined {formatDate(member.joined_at)}</div>
              )}
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {canManage && member.user_id !== currentUserId ? (
                <select
                  value={member.role}
                  onChange={e => changeRole(member.user_id, e.target.value)}
                  className="text-xs border border-gray-300 rounded px-2 py-1 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                >
                  {['super_admin', 'admin', 'editor', 'contributor', 'viewer'].map(r => (
                    <option key={r} value={r}>{r.replace('_', ' ')}</option>
                  ))}
                </select>
              ) : (
                <RoleBadge role={member.role} />
              )}
              {canManage && member.user_id !== currentUserId && (
                <Button size="sm" variant="ghost" onClick={() => removeMember(member.user_id)} className="text-red-500 hover:text-red-700">
                  Remove
                </Button>
              )}
            </div>
          </div>
        ))}
      </div>

      <InviteModal open={inviteOpen} onClose={() => setInviteOpen(false)} treeId={treeId} />
    </div>
  )
}
