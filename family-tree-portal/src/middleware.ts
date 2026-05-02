import { NextRequest, NextResponse } from 'next/server'

function hasValidTokenShape(token: string | undefined): boolean {
  if (!token) return false
  const parts = token.split('.')
  if (parts.length !== 3) return false
  try {
    const payload = JSON.parse(atob(parts[1]))
    if (!payload.userId) return false
    if (payload.exp && payload.exp < Date.now() / 1000) return false
    return true
  } catch {
    return false
  }
}

export function middleware(req: NextRequest) {
  const token = req.cookies.get('token')?.value
  const { pathname } = req.nextUrl
  const isAuthPage = pathname.startsWith('/auth/')
  const isProtected = pathname.startsWith('/dashboard') || pathname.startsWith('/trees')
  const tokenOk = hasValidTokenShape(token)

  if (isProtected && !tokenOk) {
    const loginUrl = new URL('/auth/login', req.url)
    loginUrl.searchParams.set('redirect', pathname)
    return NextResponse.redirect(loginUrl)
  }

  if (isAuthPage && tokenOk) {
    return NextResponse.redirect(new URL('/dashboard', req.url))
  }

  return NextResponse.next()
}

export const config = {
  matcher: ['/dashboard/:path*', '/trees/:path*', '/auth/:path*'],
}
