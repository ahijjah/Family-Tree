'use client'
import { useState } from 'react'
import Button from '@/components/ui/Button'
import ErrorMessage from '@/components/ui/ErrorMessage'

interface PendingChange {
  id: string
  action_type: string
  payload_json: Record<string, unknown>
  old_data_json: Record<string, unknown> | null
  submitter_email: string
  affected_person_id: string | null
  created_at: string
  status: string
}

function actionLabel(type: string): { label: string; color: string } {
  switch (type) {
    case 'add_person':     return { label: 'Add person', color: 'text-green-700 bg-green-50 border-green-200' }
    case 'edit_person':    return { label: 'Edit person', color: 'text-blue-700 bg-blue-50 border-blue-200' }
    case 'add_child':      return { label: 'Add child', color: 'text-indigo-700 bg-indigo-50 border-indigo-200' }
    case 'add_spouse':     return { label: 'Add spouse', color: 'text-rose-700 bg-rose-50 border-rose-200' }
    case 'delete_person':  return { label: 'Delete person', color: 'text-red-700 bg-red-50 border-red-200' }
    case 'delete_spouse_link': return { label: 'Remove spouse', color: 'text-orange-700 bg-orange-50 border-orange-200' }
    case 'update_spouse_association': return { label: 'Update association', color: 'text-purple-700 bg-purple-50 border-purple-200' }
    default: return { label: type, color: 'text-gray-700 bg-gray-50 border-gray-200' }
  }
}

function ChangeComparison({ change }: { change: PendingChange }) {
  const p = change.payload_json
  const o = change.old_data_json

  switch (change.action_type) {
    case 'add_person':
    case 'add_child':
      return (
        <div className="mt-2 bg-green-50 border border-green-100 rounded-lg px-3 py-2 text-xs">
          <div className="font-medium text-green-800 mb-1">New person</div>
          <PersonFields data={p} />
        </div>
      )

    case 'edit_person':
      return (
        <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
          {o && (
            <div className="bg-red-50 border border-red-100 rounded-lg px-3 py-2">
              <div className="font-medium text-red-700 mb-1">Before</div>
              <PersonFields data={o} />
            </div>
          )}
          <div className="bg-green-50 border border-green-100 rounded-lg px-3 py-2">
            <div className="font-medium text-green-700 mb-1">After</div>
            <PersonFields data={p} highlight={o} />
          </div>
        </div>
      )

    case 'add_spouse':
      return (
        <div className="mt-2 bg-rose-50 border border-rose-100 rounded-lg px-3 py-2 text-xs">
          <div className="font-medium text-rose-800 mb-1">
            {p.create_new ? 'New spouse person' : 'Link existing person as spouse'}
          </div>
          {p.create_new ? <PersonFields data={p} /> : <div className="text-gray-600">ID: {String(p.spousePersonId ?? p.spouse_person_id)}</div>}
        </div>
      )

    case 'delete_person':
      return (
        <div className="mt-2 bg-red-50 border border-red-100 rounded-lg px-3 py-2 text-xs">
          <div className="font-medium text-red-800 mb-1">Person to delete</div>
          {o ? <PersonFields data={o} /> : <div className="text-gray-500">ID: {String(p.personId)}</div>}
        </div>
      )

    case 'delete_spouse_link':
      return (
        <div className="mt-2 bg-orange-50 border border-orange-100 rounded-lg px-3 py-2 text-xs">
          <div className="font-medium text-orange-800 mb-1">Spouse link to remove</div>
          {o ? (
            <div className="text-gray-700 space-y-0.5">
              <div>Person A: <span className="font-mono">{String(o.person_id)}</span></div>
              <div>Person B: <span className="font-mono">{String(o.spouse_person_id)}</span></div>
            </div>
          ) : <div className="text-gray-500">Link ID: {String(p.linkId)}</div>}
        </div>
      )

    case 'update_spouse_association':
      return (
        <div className="mt-2 bg-purple-50 border border-purple-100 rounded-lg px-3 py-2 text-xs">
          <div className="font-medium text-purple-800 mb-1">
            {p.associated_spouse_person_id ? 'Set child association' : 'Clear child association'}
          </div>
          {p.associated_spouse_person_id
            ? <div className="text-gray-700">Associate with spouse ID: <span className="font-mono">{String(p.associated_spouse_person_id)}</span></div>
            : <div className="text-gray-500">Remove existing association</div>}
        </div>
      )

    default:
      return (
        <details className="mt-1">
          <summary className="text-xs text-gray-400 cursor-pointer hover:text-gray-600">Show payload</summary>
          <pre className="text-xs text-gray-600 bg-gray-50 rounded p-2 mt-1 overflow-x-auto">{JSON.stringify(p, null, 2)}</pre>
        </details>
      )
  }
}

function PersonFields({ data, highlight }: { data: Record<string, unknown>; highlight?: Record<string, unknown> | null }) {
  const fields = [
    { key: 'full_name', label: 'Name' },
    { key: 'gender', label: 'Gender' },
    { key: 'birth_year', label: 'Born' },
    { key: 'death_year', label: 'Died' },
  ]
  return (
    <div className="space-y-0.5">
      {fields.map(({ key, label }) => {
        const val = data[key]
        if (val == null || val === '') return null
        const changed = highlight && highlight[key] !== val
        return (
          <div key={key} className={changed ? 'font-semibold' : ''}>
            <span className="text-gray-500">{label}: </span>
            <span className="text-gray-800">{String(val)}</span>
          </div>
        )
      })}
    </div>
  )
}

export default function ApprovalsClient({ treeId, initialChanges }: { treeId: string; initialChanges: PendingChange[] }) {
  const [changes, setChanges] = useState(initialChanges)
  const [processing, setProcessing] = useState<string | null>(null)
  const [rejectingId, setRejectingId] = useState<string | null>(null)
  const [rejectionReason, setRejectionReason] = useState('')
  const [error, setError] = useState('')

  async function decide(changeId: string, decision: 'approved' | 'rejected', reason?: string) {
    setProcessing(changeId)
    setError('')
    try {
      const res = await fetch(`/api/trees/${treeId}/approvals/${changeId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ decision, rejection_reason: reason || undefined }),
      })
      const data = await res.json()
      if (!res.ok) { setError(data.error ?? 'Failed to process change'); return }
      setChanges(c => c.filter(ch => ch.id !== changeId))
      setRejectingId(null)
      setRejectionReason('')
    } catch {
      setError('Network error. Please try again.')
    } finally {
      setProcessing(null)
    }
  }

  const isDelete = (type: string) => type.startsWith('delete_')

  return (
    <div className="flex flex-col gap-4">
      <h2 className="text-base font-semibold text-gray-900">Pending approvals ({changes.length})</h2>
      {error && <ErrorMessage message={error} />}
      {changes.length === 0 ? (
        <div className="text-center py-12 text-gray-500 text-sm">No pending changes</div>
      ) : (
        <div className="bg-white rounded-xl border divide-y">
          {changes.map(change => {
            const { label, color } = actionLabel(change.action_type)
            const isRejecting = rejectingId === change.id
            const isProc = processing === change.id
            return (
              <div key={change.id} className="px-4 py-4 flex flex-col gap-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className={`text-xs font-medium px-2 py-0.5 rounded border ${color}`}>{label}</span>
                      {isDelete(change.action_type) && (
                        <span className="text-xs text-red-600 font-medium">⚠ Destructive</span>
                      )}
                    </div>
                    <div className="text-xs text-gray-500 mt-1">
                      Submitted by <span className="font-medium text-gray-700">{change.submitter_email}</span>
                      {' · '}{new Date(change.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
                    </div>
                    <ChangeComparison change={change} />
                  </div>
                </div>

                {isRejecting ? (
                  <div className="flex flex-col gap-2">
                    <textarea
                      value={rejectionReason}
                      onChange={e => setRejectionReason(e.target.value)}
                      placeholder="Reason for rejection (optional)"
                      rows={2}
                      className="text-sm border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-red-500 resize-none"
                    />
                    <div className="flex gap-2 justify-end">
                      <Button size="sm" variant="secondary" onClick={() => { setRejectingId(null); setRejectionReason('') }}>
                        Cancel
                      </Button>
                      <Button size="sm" variant="danger" loading={isProc} onClick={() => decide(change.id, 'rejected', rejectionReason)}>
                        Confirm Reject
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="flex gap-2 justify-end">
                    <Button
                      size="sm"
                      variant="danger"
                      disabled={!!processing}
                      onClick={() => setRejectingId(change.id)}
                    >Reject</Button>
                    <Button
                      size="sm"
                      loading={isProc}
                      disabled={!!processing && !isProc}
                      onClick={() => decide(change.id, 'approved')}
                    >Approve</Button>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
