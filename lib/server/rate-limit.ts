import 'server-only'
import { createHash } from 'node:crypto'
import { isIPv6 } from 'node:net'
import { headers } from 'next/headers'
import { query } from './db'

// Limits are per address, and one address can be a whole mosque or thousands of phones behind the
// same mobile carrier. They are there to stop scripts, so they sit well above what a crowd does.
const RULES = {
  create: { limit: 30, seconds: 3600 },
  claim: { limit: 300, seconds: 600 },
  update: { limit: 3000, seconds: 600 },
  unlock: { limit: 60, seconds: 600 },
  signIn: { limit: 200, seconds: 600 },
  audio: { limit: 1000, seconds: 600 },
  meaning: { limit: 1500, seconds: 600 },
} as const

const CLEANUP_MS = 60_000
let nextCleanup = 0

/** Removes old counters, at most once a minute and in small batches, without making the visitor wait. */
function cleanUp() {
  if (Date.now() < nextCleanup) return
  nextCleanup = Date.now() + CLEANUP_MS
  query(
    `DELETE FROM rate_limits WHERE key IN
       (SELECT key FROM rate_limits WHERE expires_at < now() LIMIT 10000 FOR UPDATE SKIP LOCKED)`,
  ).catch((error: Error) => console.error('[rate-limit] cleanup failed:', error.message))
}

/**
 * The visitor's address as reported by our own proxy. Entries further left in X-Forwarded-For are
 * written by the client and can't be trusted.
 */
export function clientAddress(forwardedFor: string | null, hops: number): string {
  const chain = (forwardedFor ?? '').split(',').map((part) => part.trim()).filter(Boolean)
  const address = chain.at(-Math.max(1, hops)) ?? 'unknown'
  if (!isIPv6(address) || address.toLowerCase().startsWith('::ffff:')) return address
  // One home or phone gets a whole /64 of IPv6 addresses, so the first four groups count as one visitor.
  const [head = '', tail] = address.toLowerCase().split('::')
  const start = head ? head.split(':') : []
  const end = tail ? tail.split(':') : []
  const groups = tail === undefined ? start : [...start, ...Array<string>(Math.max(0, 8 - start.length - end.length)).fill('0'), ...end]
  return `${groups.slice(0, 4).map((group) => group.replace(/^0+(?=.)/, '')).join(':')}::/64`
}

/** Counts one hit. False means the caller is over the limit. */
export async function withinLimit(action: keyof typeof RULES): Promise<boolean> {
  const { limit, seconds } = RULES[action]
  const hops = Number.parseInt(process.env.TRUSTED_PROXY_HOPS ?? '', 10) || 1
  const address = clientAddress((await headers()).get('x-forwarded-for'), hops)
  const window = Math.floor(Date.now() / 1000 / seconds)
  const key = createHash('sha256').update(`${action}|${address}|${window}`).digest('hex')
  const [row] = await query<{ hits: number }>(
    `INSERT INTO rate_limits (key, hits, expires_at) VALUES ($1, 1, now() + make_interval(secs => $2))
     ON CONFLICT (key) DO UPDATE SET hits = rate_limits.hits + 1 RETURNING hits`,
    [key, seconds],
  )
  cleanUp()
  return row!.hits <= limit
}
