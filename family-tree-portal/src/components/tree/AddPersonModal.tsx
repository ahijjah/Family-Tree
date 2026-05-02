'use client'
import { useState, useEffect } from 'react'
import Modal from '@/components/ui/Modal'
import Button from '@/components/ui/Button'
import Input from '@/components/ui/Input'
import ErrorMessage from '@/components/ui/ErrorMessage'
import type { Person, ParentLink, ChildSpouseAssociation } from './types'

interface AddPersonModalProps {
  open: boolean
  onClose: () => void
  treeId: string
  mode: 'root' | 'child'
  parentId?: string
  /** Spouses of the parent person — used to show the optional association dropdown. */
  parentSpouseIds?: string[]
  /** Full persons map so we can show spouse names in the dropdown. */
  persons?: Record<string, Person>
  role: string
  onSuccess: (person: Person, parentLink?: ParentLink, childSpouseAssociation?: ChildSpouseAssociation) => void
}

export default function AddPersonModal({
  open, onClose, treeId, mode, parentId, parentSpouseIds, persons, role, onSuccess,
}: AddPersonModalProps) {
  const [fullName, setFullName] = useState('')
  const [gender, setGender] = useState<'male' | 'female'>('male')
  const [birthYear, setBirthYear] = useState('')
  const [deathYear, setDeathYear] = useState('')
  const [associatedSpouseId, setAssociatedSpouseId] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const hasSpouses = mode === 'child' && (parentSpouseIds?.length ?? 0) > 0

  // When the modal opens, pre-select the only spouse if there is exactly one.
  // If there are multiple spouses the user must choose; if none, field is hidden.
  useEffect(() => {
    if (open && mode === 'child') {
      setAssociatedSpouseId(parentSpouseIds?.length === 1 ? parentSpouseIds[0] : '')
    }
  }, [open, mode, parentSpouseIds])

  function reset() {
    setFullName(''); setGender('male'); setBirthYear(''); setDeathYear('')
    setAssociatedSpouseId(parentSpouseIds?.length === 1 ? parentSpouseIds[0] : ''); setError('')
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const url = mode === 'child'
        ? `/api/trees/${treeId}/persons/${parentId}/children`
        : `/api/trees/${treeId}/persons`

      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          full_name: fullName,
          gender,
          birth_year: birthYear ? parseInt(birthYear) : null,
          death_year: deathYear ? parseInt(deathYear) : null,
          associated_spouse_person_id: associatedSpouseId || null,
        }),
      })
      const data = await res.json()
      if (!res.ok) { setError(data.error ?? 'Failed to add person'); return }
      if (data.pending) {
        setError('')
        alert(data.message ?? 'Change submitted for review')
        reset(); onClose()
        return
      }
      reset()
      onSuccess(data.person, data.parentLink, data.childSpouseAssociation ?? undefined)
    } catch {
      setError('Network error. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Modal open={open} onClose={() => { reset(); onClose() }} title={mode === 'child' ? 'Add child' : 'Add person'}>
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
          <Input label="Birth year" type="number" value={birthYear} onChange={e => setBirthYear(e.target.value)} placeholder="e.g. 1950" min={1} max={2100} />
          <Input label="Death year" type="number" value={deathYear} onChange={e => setDeathYear(e.target.value)} placeholder="e.g. 2020" min={1} max={2100} />
        </div>

        {hasSpouses && (
          <div className="flex flex-col gap-1">
            <label className="text-sm font-medium text-gray-700">
              Associate with spouse <span className="text-gray-400 font-normal">(optional)</span>
            </label>
            <select
              value={associatedSpouseId}
              onChange={e => setAssociatedSpouseId(e.target.value)}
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
              This is contextual only. The child remains structurally under the primary parent.
            </p>
          </div>
        )}

        {role === 'contributor' && (
          <p className="text-xs text-yellow-700 bg-yellow-50 rounded-lg px-3 py-2">
            As a contributor, this will be submitted for admin review.
          </p>
        )}
        <div className="flex gap-2 justify-end pt-1">
          <Button type="button" variant="secondary" onClick={() => { reset(); onClose() }}>Cancel</Button>
          <Button type="submit" loading={loading}>{role === 'contributor' ? 'Submit for review' : 'Add person'}</Button>
        </div>
      </form>
    </Modal>
  )
}
