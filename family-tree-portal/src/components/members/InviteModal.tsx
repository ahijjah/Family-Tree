'use client'
import { useState } from 'react'
import Modal from '@/components/ui/Modal'
import Button from '@/components/ui/Button'
import Input from '@/components/ui/Input'
import ErrorMessage from '@/components/ui/ErrorMessage'

interface InviteModalProps {
  open: boolean
  onClose: () => void
  treeId: string
}

export default function InviteModal({ open, onClose, treeId }: InviteModalProps) {
  const [email, setEmail] = useState('')
  const [role, setRole] = useState('viewer')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [inviteLink, setInviteLink] = useState('')
  const [copied, setCopied] = useState(false)

  function reset() { setEmail(''); setRole('viewer'); setError(''); setInviteLink(''); setCopied(false) }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const res = await fetch(`/api/trees/${treeId}/invitations`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          invited_email: email || null,
          role_to_assign: role,
        }),
      })
      const data = await res.json()
      if (!res.ok) { setError(data.error ?? 'Failed to create invitation'); return }
      setInviteLink(data.invite_link)
    } catch {
      setError('Network error. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(inviteLink)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // fallback: select the input
    }
  }

  return (
    <Modal open={open} onClose={() => { reset(); onClose() }} title="Invite member">
      {inviteLink ? (
        <div className="flex flex-col gap-4">
          <div className="bg-green-50 border border-green-200 rounded-lg p-4">
            <p className="text-sm font-medium text-green-800 mb-1">Invitation link created</p>
            <p className="text-xs text-green-700 mb-3">
              Share this link with the person you want to invite. They will need to sign in or create an account.
            </p>
            <div className="flex gap-2">
              <input
                readOnly
                value={inviteLink}
                onClick={e => (e.target as HTMLInputElement).select()}
                className="flex-1 text-xs border border-green-300 rounded-lg px-2 py-2 bg-white font-mono"
              />
              <Button size="sm" variant="secondary" onClick={handleCopy}>
                {copied ? 'Copied!' : 'Copy'}
              </Button>
            </div>
          </div>
          <Button onClick={() => { reset(); onClose() }}>Done</Button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          {error && <ErrorMessage message={error} />}
          <Input
            label="Email address"
            type="email"
            value={email}
            onChange={e => setEmail(e.target.value)}
            placeholder="Optional — leave blank for a shareable link"
            autoFocus
          />
          <div className="flex flex-col gap-1">
            <label className="text-sm font-medium text-gray-700">Role</label>
            <select
              value={role}
              onChange={e => setRole(e.target.value)}
              className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="admin">Admin — can edit and approve changes</option>
              <option value="editor">Editor — can edit directly</option>
              <option value="contributor">Contributor — submits for approval</option>
              <option value="viewer">Viewer — read only</option>
            </select>
          </div>
          <div className="flex gap-2 justify-end pt-1">
            <Button type="button" variant="secondary" onClick={() => { reset(); onClose() }}>Cancel</Button>
            <Button type="submit" loading={loading}>Generate invite link</Button>
          </div>
        </form>
      )}
    </Modal>
  )
}
