import { NextResponse } from 'next/server'

export class AppError extends Error {
  constructor(public statusCode: number, message: string) {
    super(message)
    this.name = 'AppError'
  }
}

export function apiError(statusCode: number, message: string): NextResponse {
  return NextResponse.json({ error: message }, { status: statusCode })
}
