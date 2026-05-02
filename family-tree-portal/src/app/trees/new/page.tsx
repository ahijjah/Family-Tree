'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import Button from '@/components/ui/Button'
import Input from '@/components/ui/Input'
import ErrorMessage from '@/components/ui/ErrorMessage'

export default function NewTreePage() {
  const router = useRouter()
  const [name, setName] = useState('')
  const [lineageMode, setLineageMode] = useState('inclusive')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const res = await fetch('/api/trees', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, lineage_mode: lineageMode }),
      })
      const data = await res.json()
      if (!res.ok) { setError(data.error ?? 'Failed to create tree'); return }
      router.push(`/trees/${data.tree.id}`)
    } catch {
      setError('Network error. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b px-4 sm:px-6 py-4">
        <div className="max-w-xl mx-auto flex items-center gap-3">
          <Link href="/dashboard" className="text-gray-400 hover:text-gray-600">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
          </Link>
          <h1 className="text-base font-bold text-gray-900">Create new tree</h1>
        </div>
      </header>

      <main className="max-w-xl mx-auto px-4 sm:px-6 py-8">
        <div className="bg-white rounded-xl border shadow-sm px-6 py-7">
          <form onSubmit={handleSubmit} className="flex flex-col gap-5">
            {error && <ErrorMessage message={error} />}
            <Input label="Tree name" value={name} onChange={e => setName(e.target.value)} required placeholder="e.g. Smith Family" autoFocus />
            <div className="flex flex-col gap-1">
              <label className="text-sm font-medium text-gray-700">Lineage mode</label>
              <div className="flex flex-col gap-2">
                {[
                  { value: 'inclusive', label: 'Inclusive', desc: 'Both males and females can have children added under them' },
                  { value: 'male_line', label: 'Male-line', desc: 'Only males can have children added under them' },
                ].map(opt => (
                  <label key={opt.value} className={`flex items-start gap-3 p-3 border rounded-lg cursor-pointer transition-colors ${lineageMode === opt.value ? 'border-indigo-500 bg-indigo-50' : 'border-gray-200 hover:bg-gray-50'}`}>
                    <input type="radio" name="lineage_mode" value={opt.value} checked={lineageMode === opt.value} onChange={() => setLineageMode(opt.value)} className="mt-0.5" />
                    <div>
                      <div className="text-sm font-medium text-gray-900">{opt.label}</div>
                      <div className="text-xs text-gray-500">{opt.desc}</div>
                    </div>
                  </label>
                ))}
              </div>
            </div>
            <Button type="submit" loading={loading} size="lg" className="w-full mt-2">Create tree</Button>
          </form>
        </div>
      </main>
    </div>
  )
}
