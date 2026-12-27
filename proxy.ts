import createMiddleware from 'next-intl/middleware'
import type { NextRequest } from 'next/server'
import { routing } from './i18n/routing'
import { buildContentSecurityPolicy } from './lib/security/csp'

const handleI18n = createMiddleware(routing)

export default function proxy(request: NextRequest) {
  const csp = buildContentSecurityPolicy(btoa(crypto.randomUUID()))
  // Next.js reads the nonce from the request header; next-intl forwards request headers.
  request.headers.set('content-security-policy', csp)
  const response = handleI18n(request)
  response.headers.set('Content-Security-Policy', csp)
  return response
}

export const config = {
  matcher: ['/', '/((?!api|_next|.*\\..*).*)'],
}
