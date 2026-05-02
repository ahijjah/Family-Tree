import { cookies } from 'next/headers'
import { verifyToken } from './auth'

export async function getSession(): Promise<{ userId: string } | null> {
  const cookieStore = cookies()
  const token = cookieStore.get('token')?.value
  if (!token) return null
  return verifyToken(token)
}
