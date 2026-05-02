'use client'
import { useState } from 'react'
import type { Person, ParentLink, SpouseLink, ChildSpouseAssociation, PendingChange } from './types'
import AddPersonModal from './AddPersonModal'
import AddSpouseModal from './AddSpouseModal'
import EditPersonModal from './EditPersonModal'
import Modal from '@/components/ui/Modal'
import Button from '@/components/ui/Button'

interface PersonNodeProps {
  person: Person
  spouseIds: string[]
  persons: Record<string, Person>
  childAssoc?: ChildSpouseAssociation
  primaryParentId?: string
  parentSpouseIds?: string[]
  pendingChanges: PendingChange[]
  treeId: string
  role: string
  lineageMode: string
  onPersonAdded: (p: Person, link?: ParentLink, childSpouseAssociation?: ChildSpouseAssociation) => void
  onPersonDeleted: (personId: string) => void
  onSpouseAdded: (l: SpouseLink, p?: Person) => void
  onAssocUpdated: (personId: string, assoc: ChildSpouseAssociation | null) => void
  onRefreshNeeded: () => void
}

function genderIcon(gender: 'male' | 'female') {
  return gender === 'male' ? '♂' : '♀'
}

function genderColor(gender: 'male' | 'female') {
  return gender === 'male' ? 'border-blue-300 bg-blue-50' : 'border-pink-300 bg-pink-50'
}

function actionLabel(type: string): string {
  switch (type) {
    case 'add_person':     return 'Add person'
    case 'edit_person':    return 'Edit'
    case 'add_child':      return 'Add child'
    case 'add_spouse':     return 'Add spouse'
    case 'delete_person':  return 'Delete'
    case 'delete_spouse_link': return 'Remove spouse'
    case 'update_spouse_association': return 'Update association'
    default: return type
  }
}

function PendingModal({
  open, onClose, treeId, personName, changes, role, onResolved,
}: {
  open: boolean
  onClose: () => void
  treeId: string
  personName: string
  changes: PendingChange[]
  role: string
  onResolved: () => void
}) {
  const [processing, setProcessing] = useState<string | null>(null)
  const [rejectingId, setRejectingId] = useState<string | null>(null)
  const [rejectionReason, setRejectionReason] = useState('')
  const [error, setError] = useState('')
  const canDecide = ['super_admin', 'admin'].includes(role)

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
      if (!res.ok) { setError(data.error ?? 'Failed'); return }
      setRejectingId(null)
      setRejectionReason('')
      onResolved()
      onClose()
    } catch {
      setError('Network error')
    } finally {
      setProcessing(null)
    }
  }

  return (
    <Modal open={open} onClose={onClose} title={`Pending changes — ${personName}`}>
      <div className="flex flex-col gap-3">
        {error && <div className="text-sm text-red-600">{error}</div>}
        {changes.map(change => {
          const isRejecting = rejectingId === change.id
          const isProc = processing === change.id
          return (
            <div key={change.id} className="border rounded-lg p-3 flex flex-col gap-2">
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded">
                  {actionLabel(change.action_type)}
                </span>
                <span className="text-xs text-gray-500">by {change.submitter_email}</span>
              </div>
              {change.old_data_json && (
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="bg-red-50 rounded p-2">
                    <div className="font-medium text-red-700 mb-1">Before</div>
                    <SimplePersonFields data={change.old_data_json} />
                  </div>
                  <div className="bg-green-50 rounded p-2">
                    <div className="font-medium text-green-700 mb-1">After</div>
                    <SimplePersonFields data={change.payload_json} />
                  </div>
                </div>
              )}
              {!change.old_data_json && (
                <div className="text-xs text-gray-600 bg-gray-50 rounded p-2">
                  <SimplePersonFields data={change.payload_json} />
                </div>
              )}
              {canDecide && (
                isRejecting ? (
                  <div className="flex flex-col gap-2">
                    <textarea
                      value={rejectionReason}
                      onChange={e => setRejectionReason(e.target.value)}
                      placeholder="Reason for rejection (optional)"
                      rows={2}
                      className="text-sm border border-gray-300 rounded px-2 py-1 focus:outline-none resize-none"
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
                    <Button size="sm" variant="danger" disabled={!!processing} onClick={() => setRejectingId(change.id)}>
                      Reject
                    </Button>
                    <Button size="sm" loading={isProc} disabled={!!processing && !isProc} onClick={() => decide(change.id, 'approved')}>
                      Approve
                    </Button>
                  </div>
                )
              )}
            </div>
          )
        })}
      </div>
    </Modal>
  )
}

function SimplePersonFields({ data }: { data: Record<string, unknown> }) {
  const show = ['full_name', 'gender', 'birth_year', 'death_year']
  const entries = show.map(k => ({ k, v: data[k] })).filter(({ v }) => v != null && v !== '')
  if (entries.length === 0) return <span className="text-gray-400 italic">No details</span>
  return (
    <>
      {entries.map(({ k, v }) => (
        <div key={k}><span className="text-gray-400">{k.replace('_', ' ')}: </span>{String(v)}</div>
      ))}
    </>
  )
}

export default function PersonNode({
  person, spouseIds, persons, childAssoc, primaryParentId, parentSpouseIds,
  pendingChanges, treeId, role, lineageMode,
  onPersonAdded, onPersonDeleted, onSpouseAdded, onAssocUpdated, onRefreshNeeded,
}: PersonNodeProps) {
  const [addChildOpen, setAddChildOpen] = useState(false)
  const [addSpouseOpen, setAddSpouseOpen] = useState(false)
  const [editOpen, setEditOpen] = useState(false)
  const [pendingOpen, setPendingOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [localPerson, setLocalPerson] = useState(person)

  const canEdit = ['super_admin', 'admin', 'editor', 'contributor'].includes(role)
  const canAddChild = canEdit && !(lineageMode === 'male_line' && localPerson.gender === 'female')
  const canDelete = canEdit
  const canSeePending = pendingChanges.length > 0

  const yearRange = [localPerson.birth_year, localPerson.death_year].filter(Boolean).join(' – ')
  const assocSpouse = childAssoc ? persons[childAssoc.associated_spouse_person_id] : null

  async function handleDelete() {
    if (!confirm(`Delete ${localPerson.full_name}? This cannot be undone easily.`)) return
    setDeleting(true)
    try {
      const res = await fetch(`/api/trees/${treeId}/persons/${localPerson.id}`, { method: 'DELETE' })
      const data = await res.json()
      if (!res.ok) {
        alert(data.error ?? 'Failed to delete')
        return
      }
      if (data.pending) {
        alert('Deletion request submitted for review.')
        onRefreshNeeded()
      } else {
        onPersonDeleted(localPerson.id)
      }
    } catch {
      alert('Network error')
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        {/* Person card */}
        <div className={`relative border-2 rounded-xl px-4 py-3 w-36 sm:w-48 shrink-0 ${genderColor(localPerson.gender)}`}>
          {/* Pending indicator badge */}
          {canSeePending && (
            <button
              onClick={() => setPendingOpen(true)}
              className="absolute -top-2 -right-2 w-5 h-5 rounded-full bg-amber-400 border-2 border-white text-white text-xs font-bold flex items-center justify-center hover:bg-amber-500 transition-colors"
              title={`${pendingChanges.length} pending change${pendingChanges.length > 1 ? 's' : ''}`}
            >
              {pendingChanges.length}
            </button>
          )}
          <div className="flex items-center justify-between gap-1 mb-1">
            <span className="text-xs text-gray-400">{genderIcon(localPerson.gender)}</span>
            <div className="flex items-center gap-1">
              {canEdit && (
                <button onClick={() => setEditOpen(true)} className="text-gray-300 hover:text-gray-600 text-xs p-0.5" title="Edit">
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536M9 11l6-6 3 3-6 6H9v-3z" />
                  </svg>
                </button>
              )}
              {canDelete && (
                <button
                  onClick={handleDelete}
                  disabled={deleting}
                  className="text-gray-300 hover:text-red-500 text-xs p-0.5 transition-colors"
                  title="Delete person"
                >
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                  </svg>
                </button>
              )}
            </div>
          </div>
          <div className="font-medium text-sm text-gray-900 leading-tight break-words">{localPerson.full_name}</div>
          {yearRange && <div className="text-xs text-gray-500 mt-0.5">{yearRange}</div>}
          {assocSpouse && (
            <div className="mt-1 text-xs text-indigo-500 leading-tight">with {assocSpouse.full_name}</div>
          )}
        </div>

        {/* Spouse tags */}
        {spouseIds.map(sid => {
          const spouse = persons[sid]
          if (!spouse) return null
          return (
            <div key={sid} className={`border rounded-xl px-3 py-2 w-32 sm:w-40 shrink-0 ${genderColor(spouse.gender)} opacity-80`}>
              <div className="flex items-center gap-1 mb-0.5">
                <span className="text-xs text-gray-400">{genderIcon(spouse.gender)}</span>
                <span className="text-xs text-gray-400">spouse</span>
              </div>
              <div className="font-medium text-xs text-gray-800 leading-tight break-words">{spouse.full_name}</div>
            </div>
          )
        })}

        {/* Action buttons */}
        {canEdit && (
          <div className="flex flex-col gap-1">
            {canAddChild && (
              <button
                onClick={() => setAddChildOpen(true)}
                className="text-xs text-indigo-600 hover:text-indigo-800 border border-dashed border-indigo-300 px-2 py-1 rounded-lg hover:border-indigo-500 transition-colors whitespace-nowrap"
              >
                + Child
              </button>
            )}
            <button
              onClick={() => setAddSpouseOpen(true)}
              className="text-xs text-rose-600 hover:text-rose-800 border border-dashed border-rose-300 px-2 py-1 rounded-lg hover:border-rose-500 transition-colors whitespace-nowrap"
            >
              + Spouse
            </button>
          </div>
        )}
      </div>

      <AddPersonModal
        open={addChildOpen}
        onClose={() => setAddChildOpen(false)}
        treeId={treeId}
        mode="child"
        parentId={localPerson.id}
        parentSpouseIds={spouseIds}
        persons={persons}
        role={role}
        onSuccess={(p, link, assoc) => {
          setAddChildOpen(false)
          if (p) {
            onPersonAdded(p, link, assoc)
          } else {
            onRefreshNeeded()
          }
        }}
      />
      <AddSpouseModal
        open={addSpouseOpen}
        onClose={() => setAddSpouseOpen(false)}
        treeId={treeId}
        personId={localPerson.id}
        role={role}
        onSuccess={(link, newP) => {
          setAddSpouseOpen(false)
          if (link) {
            onSpouseAdded(link, newP)
          } else {
            onRefreshNeeded()
          }
        }}
      />
      <EditPersonModal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        treeId={treeId}
        person={localPerson}
        role={role}
        primaryParentId={primaryParentId}
        parentSpouseIds={parentSpouseIds}
        persons={persons}
        currentAssoc={childAssoc}
        onSuccess={(updated, newAssoc) => {
          if (updated) {
            setLocalPerson(updated)
          } else {
            onRefreshNeeded()
          }
          if (newAssoc !== undefined) onAssocUpdated(localPerson.id, newAssoc)
        }}
      />
      <PendingModal
        open={pendingOpen}
        onClose={() => setPendingOpen(false)}
        treeId={treeId}
        personName={localPerson.full_name}
        changes={pendingChanges}
        role={role}
        onResolved={onRefreshNeeded}
      />
    </div>
  )
}
