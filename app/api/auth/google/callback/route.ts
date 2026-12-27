import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'
import { appUrl, signInOn } from '@/lib/server/env'
import { googleUser, sameState, unpackAttempt } from '@/lib/server/google'
import { withinLimit } from '@/lib/server/rate-limit'
import { ATTEMPT, attemptOptions, signIn } from '@/lib/server/session'

/** Where Google sends the visitor back. */
export async function GET(request: Request) {
  if (!signInOn()) return new Response(null, { status: 404 })
  const jar = await cookies()
  const attempt = unpackAttempt(jar.get(ATTEMPT)?.value)
  // Good for one try only.
  jar.set(ATTEMPT, '', { ...attemptOptions(), maxAge: 0 })
  const { searchParams } = new URL(request.url)
  const back = (failed: boolean) => {
    const next = attempt?.next ?? '/ar/me'
    return NextResponse.redirect(`${appUrl()}${failed ? `/${next.slice(1, 3)}/me?signin=failed` : next}`, 303)
  }
  // Pressed "cancel" at Google: nothing went wrong.
  if (searchParams.get('error') === 'access_denied') return back(false)
  const code = searchParams.get('code')
  if (!attempt || !code || !sameState(attempt, searchParams.get('state')) || !(await withinLimit('signIn'))) return back(true)
  try {
    const user = await googleUser(code, attempt)
    if (!user) return back(true)
    await signIn(user)
    return back(false)
  } catch (error) {
    console.error('[google] sign-in failed:', error instanceof Error ? error.message : 'unknown')
    return back(true)
  }
}
