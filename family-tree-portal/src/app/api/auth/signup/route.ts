import { NextRequest, NextResponse } from 'next/server'
import { pool } from '@/lib/db'
import { hashPassword, signToken } from '@/lib/auth'
import { apiError } from '@/lib/errors'

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const { email, password } = body

    if (!email || typeof email !== 'string' || !email.includes('@')) {
      return apiError(400, 'Valid email is required')
    }
    if (!password || typeof password !== 'string' || password.length < 6) {
      return apiError(400, 'Password must be at least 6 characters')
    }

    const existing = await pool.query('SELECT id FROM users WHERE email = $1', [email.toLowerCase()])
    if (existing.rows.length > 0) {
      return apiError(409, 'An account with this email already exists')
    }

    const password_hash = await hashPassword(password)
    const { rows } = await pool.query(
      'INSERT INTO users (email, password_hash) VALUES ($1, $2) RETURNING id, email, created_at',
      [email.toLowerCase(), password_hash]
    )
    const user = rows[0]
    const token = signToken({ userId: user.id })

    const response = NextResponse.json({ user: { id: user.id, email: user.email } }, { status: 201 })
    response.cookies.set('token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 60 * 60 * 24 * 7,
      path: '/',
    })
    return response
  } catch (err) {
    console.error('Signup error:', err)
    return apiError(500, 'Server error during signup')
  }
}
