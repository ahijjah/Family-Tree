'use client'
import { useState } from 'react'
import Modal from '@/components/ui/Modal'
import Button from '@/components/ui/Button'
import Input from '@/components/ui/Input'
import ErrorMessage from '@/components/ui/ErrorMessage'
import type { Person, ChildSpouseAssociation } from './types'

interface EditPersonModalProps {
  open: boolean
  onClose: () => void
  treeId: string
  person: Person
  role: string
  /** Present when this person is a child — the ID of their primary parent. */
  primaryParentId?: string
  /** Spouses of the primary parent, for the association dropdown. */
  parentSpouseIds?: string[]
  /** Full persons map for showing names in the dropdown. */
  persons?: Record<string, Person>
  /** The child's current spouse association, if any. */
  currentAssoc?: ChildSpouseAssociation
  onSuccess: (updated: Person, newAssoc?: ChildSpouseAssociation | null) => void
}

export default function EditPersonModal({
  open, onClose, treeId, person, role,
  primaryParentId, parentSpouseIds, persons, currentAssoc,
  onSuccess,
}: EditPersonModalProps) {
  const [fullName, setFullName] = useState(person.full_name)
  const [gender, setGender] = useState<'male' | 'female'>(person.gender)
  const [birthYear, setBirthYear] = useState(person.birth_year?.toString() ?? '')
  const [deathYear, setDeathYear] = useState(person.death_year?.toString() ?? '')
  const [assocSpouseId, setAssocSpouseId] = useState(
    currentAssoc?.associated_spouse_person_id ?? ''
  )
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const showAssocField = !!primaryParentId && (parentSpouseIds?.length ?? 0) > 0

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      // 1. Update the person's core fields.
      const personRes = await fetch(`/api/trees/${treeId}/persons/${person.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          full_name: fullName,
          gender,
          birth_year: birthYear ? parseInt(birthYear) : null,
          death_year: deathYear ? parseInt(deathYear) : null,
        }),
      })
      const personData = await personRes.json()
      if (!personRes.ok) { setError(personData.error ?? 'Failed to update person'); return }
      if (personData.pending) { alert(personData.message ?? 'Change submitted for review'); onClose(); return }

      const updatedPerson: Person = personData.person

      // 2. Update the spouse association if the field is shown and the value changed.
      if (showAssocField) {
        const prevId = currentAssoc?.associated_spouse_person_id ?? ''
        const nextId = assocSpouseId

        if (prevId !== nextId) {
          const assocRes = await fetch(`/api/trees/${treeId}/persons/${person.id}/spouse-association`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              associated_spouse_person_id: nextId || null,
            }),
          })
          const assocData = await assocRes.json()
          if (!assocRes.ok) { setError(assocData.error ?? 'Failed to update spouse association'); return }
          if (assocData.pending) {
            alert(assocData.message ?? 'Change submitted for review')
            onSuccess(updatedPerson)
            onClose()
            return
          }
          // assocData.association is either the new ChildSpouseAssociation or null (cleared)
          onSuccess(updatedPerson, assocData.association as ChildSpouseAssociation | null)
          onClose()
          return
        }
      }

      // No association change.
      onSuccess(updatedPerson)
      onClose()
    } catch {
      setError('Network error. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Edit person">
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        {error && <ErrorMessage message={error} />}
        <Input label="Full name" value={fullName} onChange={e => setFullName(e.target.value)} required autoFocus />
        <div className="flex flex-col gap-1">
          <label className="text-sm font-medium text-gray-700">Gender</label>
          <div className="flex gap-3">
            {(['male', 'female'] as const).map(g => (
              <label key={g} className="flex items-center gap-2 cursor-pointer">
                <input type="radio" value={g} checked={gender === g} onChange={() => setGender(g)} />
                <span className="text-sm capitalize">{g}</span>
              </label>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Input label="Birth year" type="number" value={birthYear} onChange={e => setBirthYear(e.target.value)} placeholder="Optional" />
          <Input label="Death year" type="number" value={deathYear} onChange={e => setDeathYear(e.target.value)} placeholder="Optional" />
        </div>

        {showAssocField && (
          <div className="flex flex-col gap-1">
            <label className="text-sm font-medium text-gray-700">
              Associated spouse <span className="text-gray-400 font-normal">(optional)</span>
            </label>
            <select
              value={assocSpouseId}
              onChange={e => setAssocSpouseId(e.target.value)}
              className="rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
            >
              <option value="">— none —</option>
              {parentSpouseIds!.map(sid => {
                const sp = persons?.[sid]
                return (
                  <option key={sid} value={sid}>
                    {sp ? sp.full_name : sid}
                  </option>
                )
              })}
            </select>
            <p className="text-xs text-gray-500">
              Contextual only — does not change the child&apos;s position in the tree.
            </p>
          </div>
        )}

        {role === 'contributor' && (
          <p className="text-xs text-yellow-700 bg-yellow-50 rounded-lg px-3 py-2">
            As a contributor, this will be submitted for admin review.
          </p>
        )}
        <div className="flex gap-2 justify-end pt-1">
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={loading}>{role === 'contributor' ? 'Submit for review' : 'Save changes'}</Button>
        </div>
      </form>
    </Modal>
  )
}
