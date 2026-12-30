import 'server-only'
import type { KhatmaStatus } from './khatma.service'
import { moveClaims } from './khatma.service'
import { query } from './db'
import type { Listing } from './listing.service'
import { seal, unseal } from './seal'
import { hashSecret, isSecret, newSecret } from './tokens'
import type { Split } from '@/lib/quran/splits'

export type Account = { id: string; email: string }
/** What proves somebody's rights in one khatma. */
export type Keys = { slug: string; reader?: string; organizer?: string }

export const SESSION_DAYS = 180

/** The account of a Google user, made at their first sign-in, and a new session for this browser. */
export async function openSession(google: { id: string; email: string }): Promise<{ account: Account; token: string }> {
  const [account] = await query<Account>(
    `INSERT INTO accounts (google_id, email) VALUES ($1, $2)
     ON CONFLICT (google_id) DO UPDATE SET email = EXCLUDED.email RETURNING id, email`,
    [google.id, google.email],
  )
  const token = newSecret()
  await query('DELETE FROM sessions WHERE expires_at < now()')
  await query('INSERT INTO sessions (token_hash, account_id, expires_at) VALUES ($1, $2, now() + make_interval(days => $3))', [
    hashSecret(token), account!.id, SESSION_DAYS,
  ])
  return { account: account!, token }
}

export async function accountOf(token: string): Promise<Account | null> {
  const [account] = await query<Account>(
    'SELECT a.id, a.email FROM sessions s JOIN accounts a ON a.id = s.account_id WHERE s.token_hash = $1 AND s.expires_at > now()',
    [hashSecret(token)],
  )
  return account ?? null
}

export const closeSession = (token: string) => query('DELETE FROM sessions WHERE token_hash = $1', [hashSecret(token)])

/** Ends every session and forgets the keys. The khatmas themselves stay: other people read in them. */
export const deleteAccount = (id: string) => query('DELETE FROM accounts WHERE id = $1', [id])

type SavedRow = { slug: string; khatma_id: string; reader_key: Buffer | null; organizer_key: Buffer | null }
const place = (account: string, khatma: string, kind: 'reader' | 'organizer') => `${account}|${khatma}|${kind}`
const opened = (account: string, row: SavedRow): Keys => ({
  slug: row.slug,
  reader: unseal(row.reader_key, place(account, row.khatma_id, 'reader')),
  organizer: unseal(row.organizer_key, place(account, row.khatma_id, 'organizer')),
})

export async function savedKeys(account: string, slug: string): Promise<Keys | null> {
  const [row] = await query<SavedRow>(
    `SELECT k.slug, s.khatma_id, s.reader_key, s.organizer_key FROM saved_khatmas s
     JOIN khatmas k ON k.id = s.khatma_id WHERE s.account_id = $1 AND k.slug = $2`,
    [account, slug],
  )
  return row ? opened(account, row) : null
}

/** The latest ones, running khatmas first. */
export async function allSavedKeys(account: string, limit: number): Promise<Keys[]> {
  const rows = await query<SavedRow>(
    `SELECT k.slug, s.khatma_id, s.reader_key, s.organizer_key FROM saved_khatmas s
     JOIN khatmas k ON k.id = s.khatma_id WHERE s.account_id = $1
     ORDER BY (k.status = 'active') DESC, s.saved_at DESC LIMIT $2`,
    [account, limit],
  )
  return rows.map((row) => opened(account, row))
}

/** Keeps the given keys and leaves the other one as it was. With `first`, a key that is already there stays. */
export async function saveKeys(account: string, { slug, reader, organizer }: Keys, first = false): Promise<void> {
  const [khatma] = await query<{ id: string }>('SELECT id FROM khatmas WHERE slug = $1', [slug])
  if (!khatma) return
  await query(
    `INSERT INTO saved_khatmas (account_id, khatma_id, reader_key, organizer_key) VALUES ($1, $2, $3, $4)
     ON CONFLICT (account_id, khatma_id) DO UPDATE SET
       reader_key = CASE WHEN $5 THEN COALESCE(saved_khatmas.reader_key, EXCLUDED.reader_key) ELSE COALESCE(EXCLUDED.reader_key, saved_khatmas.reader_key) END,
       organizer_key = COALESCE(EXCLUDED.organizer_key, saved_khatmas.organizer_key)`,
    [
      account, khatma.id,
      reader ? seal(reader, place(account, khatma.id, 'reader')) : null,
      organizer ? seal(organizer, place(account, khatma.id, 'organizer')) : null,
      first,
    ],
  )
}

export type MyKhatma = {
  slug: string
  name: string
  split: Split
  status: KhatmaStatus
  listing: Listing
  organizer: boolean
  /** Parts being read now with this key. */
  mine: number[]
  /** Holds or finished at least one part. */
  reads: boolean
  counts: { total: number; done: number; reading: number; open: number }
}

/** The khatmas in which these keys really open something. A key that doesn't fit shows nothing. */
export async function khatmasFor(keys: Keys[]): Promise<MyKhatma[]> {
  if (!keys.length) return []
  const hash = (key: string | undefined) => (key && isSecret(key) ? hashSecret(key) : null)
  const rows = await query<Omit<MyKhatma, 'counts'> & { total: number; done: number; reading: number }>(
    `SELECT k.slug, m.name, k.split, k.status, k.listing, COALESCE(k.organizer_key_hash = h.organizer, false) AS organizer,
            p.mine, p.reads, p.total, p.done, p.reading
     FROM unnest($1::text[], $2::bytea[], $3::bytea[]) AS h (slug, reader, organizer)
     JOIN khatmas k ON k.slug = h.slug JOIN memorials m ON m.id = k.memorial_id
     CROSS JOIN LATERAL (
       SELECT count(*)::int AS total, count(*) FILTER (WHERE status = 'done')::int AS done,
              count(*) FILTER (WHERE status = 'claimed' AND expires_at > now())::int AS reading,
              COALESCE(array_agg(n::int ORDER BY n) FILTER (WHERE status = 'claimed' AND expires_at > now() AND reader_hash = h.reader), '{}') AS mine,
              COALESCE(bool_or(status <> 'open' AND reader_hash = h.reader), false) AS reads
       FROM parts WHERE khatma_id = k.id) p
     WHERE k.organizer_key_hash = h.organizer OR p.reads
     ORDER BY (k.status = 'active') DESC, k.created_at DESC`,
    [keys.map((k) => k.slug), keys.map((k) => hash(k.reader)), keys.map((k) => hash(k.organizer))],
  )
  return rows.map(({ total, done, reading, ...row }) => ({ ...row, counts: { total, done, reading, open: total - done - reading } }))
}

/**
 * Brings what a browser already holds into the account. Where the account has another reader key
 * for the same khatma, the browser's parts move to it, so both sets belong to one reader.
 */
export async function importKeys(account: string, keys: Keys[]): Promise<void> {
  const valid = new Map((await khatmasFor(keys)).map((khatma) => [khatma.slug, khatma]))
  for (const { slug, reader, organizer } of keys) {
    const khatma = valid.get(slug)
    if (!khatma) continue
    const saved = await savedKeys(account, slug)
    if (reader && khatma.reads && saved?.reader && saved.reader !== reader) await moveClaims(slug, reader, saved.reader)
    await saveKeys(account, {
      slug,
      reader: khatma.reads && !saved?.reader ? reader : undefined,
      organizer: khatma.organizer ? organizer : undefined,
    })
  }
}
