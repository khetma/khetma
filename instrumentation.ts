import type { Instrumentation } from 'next'
import { sendAlert } from '@/lib/server/alerts'

/** Next.js calls this for every error on the server, and writes it to the log itself. */
export const onRequestError: Instrumentation.onRequestError = (error, _request, { routeType, routePath }) =>
  sendAlert(error, `${routeType} ${routePath}`)
