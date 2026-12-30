import 'server-only'
import { createHmac } from 'node:crypto'
import { isIPv6 } from 'node:net'
import { headers } from 'next/headers'
import { query } from './db'
import { tidyUp } from './housekeeping'

// Limits are per address, and one address can be a whole mosque or thousands of phones behind the
// same mobile carrier. They are there to stop scripts, so they sit well above what a crowd does.
const RULES = {
  create: { limit: 60, seconds: 3600 },
  claim: { limit: 300, seconds: 600 },
  unlock: { limit: 60, seconds: 600 },
  signIn: { limit: 200, seconds: 600 },
  audio: { limit: 1000, seconds: 600 },
  meaning: { limit: 1500, seconds: 600 },
} as const

// For what somebody does with a key that is really theirs. These count per key and never per
// address, so nobody on the same network can stop a reader from finishing.
const KEY_RULES = {
  update: { limit: 600, seconds: 600 },
  savePage: { limit: 1200, seconds: 600 },
} as const

/** One IPv6 customer can be given 65,536 networks. Together they may do this many times what one may. */
const WIDE = 10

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

/** Counts one hit. The key is scrambled with a secret, so the table can't be turned back into addresses. */
async function count(what: string, limit: number, seconds: number): Promise<boolean> {
  const window = Math.floor(Date.now() / 1000 / seconds)
  const key = createHmac('sha256', process.env.DATABASE_URL ?? '').update(`${what}|${window}`).digest('hex')
  const [row] = await query<{ hits: number }>(
    `INSERT INTO rate_limits (key, hits, expires_at) VALUES ($1, 1, now() + make_interval(secs => $2))
     ON CONFLICT (key) DO UPDATE SET hits = rate_limits.hits + 1 RETURNING hits`,
    [key, seconds],
  )
  tidyUp()
  return row!.hits <= limit
}

/** False means that this visitor's address is over the limit. */
export async function withinLimit(action: keyof typeof RULES): Promise<boolean> {
  const { limit, seconds } = RULES[action]
  const hops = Number.parseInt(process.env.TRUSTED_PROXY_HOPS ?? '', 10) || 1
  const address = clientAddress((await headers()).get('x-forwarded-for'), hops)
  if (!(await count(`${action}|${address}`, limit, seconds))) return false
  if (!address.endsWith('::/64')) return true
  return count(`${action}|${address.split(':').slice(0, 3).join(':')}::/48`, limit * WIDE, seconds)
}

/** The same for a reader or organizer key. Check that the key is real first. */
export const keyWithinLimit = (action: keyof typeof KEY_RULES, secret: string) =>
  count(`${action}|${secret}`, KEY_RULES[action].limit, KEY_RULES[action].seconds)

/** For something the whole site shares, such as the requests another service allows us in a minute. */
export const siteWithinLimit = (what: string, limit: number) => count(`site|${what}`, limit, 60)
