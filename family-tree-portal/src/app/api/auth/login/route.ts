import { NextRequest, NextResponse } from 'next/server'
import { pool } from '@/lib/db'
import { comparePassword, signToken } from '@/lib/auth'
import { apiError } from '@/lib/errors'

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const { email, password } = body

    if (!email || !password) {
      return apiError(400, 'Email and password are required')
    }

    const { rows } = await pool.query(
      'SELECT id, email, password_hash FROM users WHERE email = $1',
      [email.toLowerCase()]
    )
    const user = rows[0]
    if (!user) {
      return apiError(401, 'Invalid email or password')
    }

    const valid = await comparePassword(password, user.password_hash)
    if (!valid) {
      return apiError(401, 'Invalid email or password')
    }

    const token = signToken({ userId: user.id })
    const response = NextResponse.json({ user: { id: user.id, email: user.email } })
    response.cookies.set('token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 60 * 60 * 24 * 7,
      path: '/',
    })
    return response
  } catch (err) {
    console.error('Login error:', err)
    return apiError(500, 'Server error during login')
  }
}
