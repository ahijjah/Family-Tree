'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Button from '@/components/ui/Button'
import ErrorMessage from '@/components/ui/ErrorMessage'

export default function AcceptInviteButton({ token, treeId }: { token: string; treeId: string }) {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function handleAccept() {
    setLoading(true)
    setError('')
    try {
      const res = await fetch(`/api/invite/${token}`, { method: 'POST' })
      const data = await res.json()
      if (!res.ok) { setError(data.error ?? 'Failed to accept invitation'); return }
      router.push(`/trees/${data.treeId}`)
    } catch {
      setError('Network error. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex flex-col gap-3">
      {error && <ErrorMessage message={error} />}
      <Button onClick={handleAccept} loading={loading} size="lg" className="w-full">
        Accept &amp; Join
      </Button>
    </div>
  )
}
