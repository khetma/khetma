import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'
import { appUrl, signInOn } from '@/lib/server/env'
import { googleAddress, newAttempt, packAttempt, safePath } from '@/lib/server/google'
import { withinLimit } from '@/lib/server/rate-limit'
import { ATTEMPT, attemptOptions } from '@/lib/server/session'

/** Sends the visitor to Google. */
export async function GET(request: Request) {
  if (!signInOn()) return new Response(null, { status: 404 })
  const next = safePath(new URL(request.url).searchParams.get('next'))
  if (!(await withinLimit('signIn'))) return NextResponse.redirect(`${appUrl()}/${next.slice(1, 3)}/me?signin=failed`, 303)
  const attempt = newAttempt(next)
  ;(await cookies()).set(ATTEMPT, packAttempt(attempt), attemptOptions())
  return NextResponse.redirect(googleAddress(attempt), 303)
}
