import createMiddleware from 'next-intl/middleware'
import type { NextRequest } from 'next/server'
import { routing } from './i18n/routing'
import { buildContentSecurityPolicy } from './lib/security/csp'

const handleI18n = createMiddleware(routing)

// Khatma pages. The browser gets its reader key here, before it claims anything: if the answer to
// the first claim is lost on a bad connection, the part is still theirs.
const KHATMA = /^\/(?:ar|en)\/k\//
const newKey = () => Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString('base64url')

export default function proxy(request: NextRequest) {
  const csp = buildContentSecurityPolicy(btoa(crypto.randomUUID()))
  // Next.js reads the nonce from the request header; next-intl forwards request headers.
  request.headers.set('content-security-policy', csp)
  const response = handleI18n(request)
  response.headers.set('Content-Security-Policy', csp)
  if (KHATMA.test(request.nextUrl.pathname) && !request.cookies.has('kh_reader') && !request.cookies.has('kh_session')) {
    response.cookies.set('kh_reader', newKey(), { httpOnly: true, sameSite: 'lax', secure: process.env.APP_URL?.startsWith('https://'), path: '/', maxAge: 31_536_000 })
  }
  return response
}

export const config = {
  matcher: ['/', '/((?!api|_next|.*\\.(?:ico|png|jpg|jpeg|svg|webp|avif|woff2|txt|xml|json|webmanifest)$).*)'],
}
