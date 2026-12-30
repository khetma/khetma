import { appUrl, contactEmail } from '@/lib/server/env'

// The settings are only known when the app runs, not when it is built.
export const dynamic = 'force-dynamic'

const VALID_MS = 180 * 24 * 60 * 60_000

/** Where to report a security problem (RFC 9116). */
export function GET() {
  const email = contactEmail()
  const lines = [
    'Contact: https://github.com/khetma/khetma/security/advisories/new',
    ...(email ? [`Contact: mailto:${email}`] : []),
    `Expires: ${new Date(Date.now() + VALID_MS).toISOString()}`,
    'Preferred-Languages: ar, en',
    `Canonical: ${appUrl()}/.well-known/security.txt`,
    'Policy: https://github.com/khetma/khetma/blob/main/SECURITY.md',
  ]
  return new Response(`${lines.join('\n')}\n`, { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=3600' } })
}
