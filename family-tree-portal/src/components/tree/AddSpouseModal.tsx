'use client'
import { useState } from 'react'
import Modal from '@/components/ui/Modal'
import Button from '@/components/ui/Button'
import Input from '@/components/ui/Input'
import ErrorMessage from '@/components/ui/ErrorMessage'
import type { SpouseLink, Person } from './types'

interface AddSpouseModalProps {
  open: boolean
  onClose: () => void
  treeId: string
  personId: string
  role: string
  onSuccess: (link: SpouseLink, newPerson?: Person) => void
}

export default function AddSpouseModal({ open, onClose, treeId, personId, role, onSuccess }: AddSpouseModalProps) {
  const [mode, setMode] = useState<'new' | 'existing'>('new')
  const [fullName, setFullName] = useState('')
  const [gender, setGender] = useState<'male' | 'female'>('female')
  const [birthYear, setBirthYear] = useState('')
  const [deathYear, setDeathYear] = useState('')
  const [spousePersonId, setSpousePersonId] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  function reset() {
    setFullName(''); setGender('female'); setBirthYear(''); setDeathYear(''); setSpousePersonId(''); setError('')
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const body = mode === 'new'
        ? { create_new: true, full_name: fullName, gender, birth_year: birthYear ? parseInt(birthYear) : null, death_year: deathYear ? parseInt(deathYear) : null }
        : { create_new: false, spouse_person_id: spousePersonId }

      const res = await fetch(`/api/trees/${treeId}/persons/${personId}/spouses`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const data = await res.json()
      if (!res.ok) { setError(data.error ?? 'Failed to add spouse'); return }
      if (data.pending) {
        alert(data.message ?? 'Change submitted for review')
        reset(); onClose(); return
      }
      reset()
      onSuccess(data.spouseLink, data.newPerson)
    } catch {
      setError('Network error. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Modal open={open} onClose={() => { reset(); onClose() }} title="Add spouse">
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        {error && <ErrorMessage message={error} />}
        <div className="flex gap-3">
          {(['new', 'existing'] as const).map(m => (
            <label key={m} className="flex items-center gap-2 cursor-pointer">
              <input type="radio" value={m} checked={mode === m} onChange={() => setMode(m)} />
              <span className="text-sm">{m === 'new' ? 'Create new person' : 'Link existing person'}</span>
            </label>
          ))}
        </div>

        {mode === 'new' ? (
          <>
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
          </>
        ) : (
          <Input label="Person ID" value={spousePersonId} onChange={e => setSpousePersonId(e.target.value)} required placeholder="Paste the person's ID" helper="Get the ID from the person's profile" />
        )}

        {role === 'contributor' && (
          <p className="text-xs text-yellow-700 bg-yellow-50 rounded-lg px-3 py-2">
            As a contributor, this will be submitted for admin review.
          </p>
        )}
        <div className="flex gap-2 justify-end pt-1">
          <Button type="button" variant="secondary" onClick={() => { reset(); onClose() }}>Cancel</Button>
          <Button type="submit" loading={loading}>{role === 'contributor' ? 'Submit for review' : 'Add spouse'}</Button>
        </div>
      </form>
    </Modal>
  )
}
