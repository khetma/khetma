import 'server-only'
import { createHash, timingSafeEqual } from 'node:crypto'
import { appUrl } from './env'
import { isSecret, newSecret } from './tokens'

/**
 * Sign-in with Google (OpenID Connect, authorization code with PKCE). Only the address and
 * Google's id for the person are asked for; no access to their mail or files.
 */
const callback = () => `${appUrl()}/api/auth/google/callback`

/** What this browser must bring back, so a sign-in started by somebody else is refused. */
export type Attempt = { state: string; verifier: string; nonce: string; next: string }

export const newAttempt = (next: string): Attempt => ({ state: newSecret(), verifier: newSecret(), nonce: newSecret(), next })
export const packAttempt = (a: Attempt) => [a.state, a.verifier, a.nonce, a.next].join('.')
export function unpackAttempt(value: string | undefined): Attempt | null {
  const [state, verifier, nonce, next, ...rest] = (value ?? '').split('.')
  return isSecret(state) && isSecret(verifier) && isSecret(nonce) && next && !rest.length ? { state, verifier, nonce, next: safePath(next) } : null
}

/** Only a page of this site, whatever the address asked for. */
export const safePath = (path: string | null): string => (path && /^\/(ar|en)(\/[a-z0-9-]+)*$/.test(path) ? path : '/ar/me')

export function googleAddress({ state, verifier, nonce }: Attempt): string {
  return `https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID!.trim(),
    redirect_uri: callback(),
    response_type: 'code',
    scope: 'openid email',
    state,
    nonce,
    code_challenge: createHash('sha256').update(verifier).digest('base64url'),
    code_challenge_method: 'S256',
    // People share phones and computers: let them choose who they are.
    prompt: 'select_account',
  })}`
}

export const sameState = (attempt: Attempt, state: string | null) =>
  isSecret(state ?? undefined) && timingSafeEqual(Buffer.from(attempt.state), Buffer.from(state!))

/**
 * Trades Google's code for the person. The token comes straight from Google over HTTPS, which is
 * why its signature needs no second check (OpenID Connect Core, 3.1.3.7), but its contents do.
 */
export async function googleUser(code: string, attempt: Attempt): Promise<{ id: string; email: string } | null> {
  const clientId = process.env.GOOGLE_CLIENT_ID!.trim()
  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: process.env.GOOGLE_CLIENT_SECRET!.trim(),
      code,
      code_verifier: attempt.verifier,
      grant_type: 'authorization_code',
      redirect_uri: callback(),
    }),
    cache: 'no-store',
    signal: AbortSignal.timeout(10_000),
  })
  if (!response.ok) {
    // Never the body: it can hold tokens.
    console.error('[google] token answer', response.status)
    return null
  }
  const { id_token: token } = (await response.json()) as { id_token?: string }
  return readIdToken(token ?? '', clientId, attempt.nonce)
}

export function readIdToken(token: string, clientId: string, nonce: string, now = Date.now()): { id: string; email: string } | null {
  let claims: Record<string, unknown>
  try {
    claims = JSON.parse(Buffer.from(token.split('.')[1] ?? '', 'base64url').toString('utf8'))
  } catch {
    return null
  }
  const { iss, aud, exp, sub, email } = claims
  const good =
    (iss === 'https://accounts.google.com' || iss === 'accounts.google.com') &&
    aud === clientId &&
    typeof exp === 'number' && exp * 1000 > now &&
    claims.nonce === nonce &&
    claims.email_verified === true
  return good && typeof sub === 'string' && /^\d{1,255}$/.test(sub) && typeof email === 'string' && email.length <= 320
    ? { id: sub, email: email.toLowerCase() }
    : null
}
