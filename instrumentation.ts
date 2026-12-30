import type { Instrumentation } from 'next'
import { sendAlert } from '@/lib/server/alerts'
import { settingsProblems, settingsWarnings } from '@/lib/server/check-env'

/** Runs once when the server starts. A wrong setting stops it here, before a visitor finds out. */
export function register() {
  if (process.env.NODE_ENV !== 'production') return
  for (const warning of settingsWarnings(process.env)) console.warn(`[settings] ${warning}`)
  const problems = settingsProblems(process.env)
  if (!problems.length) return
  console.error(`[settings] ${problems.join('; ')}`)
  process.exit(1)
}

/** Next.js calls this for every error on the server, and writes it to the log itself. */
export const onRequestError: Instrumentation.onRequestError = (error, _request, { routeType, routePath }) =>
  sendAlert(error, `${routeType} ${routePath}`)
