import 'server-only'
import { query } from './db'
import { forgetOldClaims, forgetUnread } from './khatma.service'

const EVERY_MS = 60_000
let next = 0
/** This one looks at every old khatma. */
const UNREAD_EVERY_MS = 60 * 60_000
let nextUnread = 0

/** Removes what is no longer needed, at most once a minute and in small batches, without making the visitor wait. */
export function tidyUp() {
  if (Date.now() < next) return
  next = Date.now() + EVERY_MS
  const unread = Date.now() >= nextUnread
  if (unread) nextUnread = Date.now() + UNREAD_EVERY_MS
  Promise.all([
    unread && forgetUnread(),
    query(
      `DELETE FROM rate_limits WHERE key IN
         (SELECT key FROM rate_limits WHERE expires_at < now() LIMIT 10000 FOR UPDATE SKIP LOCKED)`,
    ),
    forgetOldClaims(),
  ]).catch((error: Error) => console.error('[housekeeping] failed:', error.message))
}
