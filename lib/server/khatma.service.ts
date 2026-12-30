import 'server-only'
import type { PoolClient } from 'pg'
import { MAX_HELD, partCount, type Split } from '@/lib/quran/splits'
import type { CreateInput, DetailsInput } from '@/lib/schemas'
import { query, transaction } from './db'
import { memo } from './memo'
import type { Listing } from './listing.service'
import { hashSecret, newSecret, newSlug } from './tokens'

export type KhatmaStatus = 'active' | 'completed' | 'closed'
export type PartView = {
  n: number
  status: 'open' | 'claimed' | 'done'
  reader: string | null
  minutesLeft: number | null
  mine: boolean
  /** Their time ran out, but nobody else took it: they can still read on and finish. */
  late: boolean
  /** Theirs, with their name still on it, even if the time ran out. */
  named: boolean
  extended: boolean
  pageOffset: number
  /** Theirs, without a name, and they may put one back. */
  canName: boolean
}
export type KhatmaView = {
  slug: string
  memorialSlug: string
  name: string
  gender: 'm' | 'f'
  dua: string
  split: Split
  pagesPerPart: number
  holdMinutes: number
  targetDate: string | null
  status: KhatmaStatus
  isOrganizer: boolean
  /** May correct the name and prayer, which every khatma for this person shares. */
  canEdit: boolean
  listing: Listing
  /** Strangers have, or once had, this link, and this visitor could be one of them. */
  guarded: boolean
  parts: PartView[]
  counts: { total: number; done: number; reading: number; open: number }
}

/** A part nobody holds: never claimed, or the claim ran out. */
const IS_OPEN = `(status = 'open' OR (status = 'claimed' AND expires_at <= now()))`

async function insertKhatma(
  client: PoolClient,
  memorialId: string,
  settings: { split: Split; pagesPerPart: number; holdMinutes: number; targetDate: string | null; listed?: boolean },
  trusted: boolean,
) {
  const slug = newSlug()
  const organizerKey = newSecret()
  const [khatma] = await query<{ id: string }>(
    `INSERT INTO khatmas (memorial_id, slug, split, pages_per_part, hold_minutes, target_date, organizer_key_hash, listing, trusted)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING id`,
    [memorialId, slug, settings.split, settings.pagesPerPart, settings.holdMinutes, settings.targetDate, hashSecret(organizerKey), settings.listed ? 'waiting' : 'private', trusted],
    client,
  )
  await query(
    'INSERT INTO parts (khatma_id, n) SELECT $1, generate_series(1, $2::int)',
    [khatma!.id, partCount(settings.split, settings.pagesPerPart)],
    client,
  )
  return { slug, organizerKey }
}

export function createKhatma(input: CreateInput) {
  return transaction(async (client) => {
    const [memorial] = await query<{ id: string }>(
      'INSERT INTO memorials (slug, name, gender, dua) VALUES ($1, $2, $3, $4) RETURNING id',
      [newSlug(), input.name, input.gender, input.dua],
      client,
    )
    return insertKhatma(client, memorial!.id, input, true)
  })
}

/** How many khatmas can be read for one person at the same time. The family can go on to twice that, so nobody can use up their places. */
export const MAX_RUNNING = 20

/**
 * Another khatma for the same person, with the settings of the one it is started from. Whoever made
 * the first one (`organizers` holds the visitor's keys) can start more at any time, and is trusted
 * with those too. Anyone else can once no part is left to claim, so that a family isn't spread over
 * many half-empty khatmas.
 */
export function startAnother(memorialSlug: string, { from, organizers = [] }: { from?: string; organizers?: string[] } = {}) {
  return transaction(async (client) => {
    // Locked, so of two people pressing at once the second sees the khatma the first one started.
    const [memorial] = await query<{ id: string }>(
      'SELECT id FROM memorials WHERE slug = $1 FOR UPDATE',
      [memorialSlug],
      client,
    )
    if (!memorial) return null
    const [now] = await query<{ running: number; room: boolean; trusted: boolean }>(
      `SELECT count(*) FILTER (WHERE k.status = 'active')::int AS running,
              COALESCE(bool_or(k.status = 'active' AND EXISTS (SELECT 1 FROM parts WHERE khatma_id = k.id AND ${IS_OPEN})), false) AS room,
              COALESCE(bool_or(k.trusted AND k.organizer_key_hash = ANY($2::bytea[])), false) AS trusted
       FROM khatmas k WHERE k.memorial_id = $1`,
      [memorial.id, organizers.map(hashSecret)],
      client,
    )
    const { running, room, trusted } = now!
    if (running >= (trusted ? 2 : 1) * MAX_RUNNING || (room && !trusted)) return null
    const [last] = await query<{ split: Split; pages_per_part: number; hold_minutes: number; target_date: string | null }>(
      `SELECT split, pages_per_part, hold_minutes,
              CASE WHEN status = 'active' AND target_date >= current_date THEN target_date::text END AS target_date
       FROM khatmas WHERE memorial_id = $1
       ORDER BY (slug = $2) DESC NULLS LAST, (status = 'active') DESC, created_at DESC LIMIT 1`,
      [memorial.id, from ?? null],
      client,
    )
    if (!last) return null
    return insertKhatma(client, memorial.id, {
      split: last.split,
      pagesPerPart: last.pages_per_part,
      holdMinutes: last.hold_minutes,
      targetDate: last.target_date,
    }, trusted)
  })
}

export async function getKhatma(
  slug: string,
  secrets: { reader?: string; organizer?: string } = {},
): Promise<KhatmaView | null> {
  const [khatma] = await query<{
    id: string
    memorial_slug: string
    name: string
    gender: 'm' | 'f'
    dua: string
    split: Split
    pages_per_part: number
    hold_minutes: number
    target_date: string | null
    status: KhatmaStatus
    is_organizer: boolean
    trusted: boolean
    was_public: boolean
    listing: Listing
  }>(
    `SELECT k.id, m.slug AS memorial_slug, m.name, m.gender, m.dua, k.split, k.pages_per_part, k.hold_minutes,
            k.target_date::text, k.status, COALESCE(k.organizer_key_hash = $2, false) AS is_organizer,
            k.trusted, k.was_public, k.listing
     FROM khatmas k JOIN memorials m ON m.id = k.memorial_id WHERE k.slug = $1`,
    [slug, secrets.organizer ? hashSecret(secrets.organizer) : null],
  )
  if (!khatma) return null
  const parts = await query<PartView>(
    `SELECT n,
            CASE WHEN ${IS_OPEN} THEN 'open' ELSE status END AS status,
            CASE WHEN ${IS_OPEN} THEN NULL ELSE reader_name END AS reader,
            CASE WHEN status = 'claimed' AND expires_at > now()
                 THEN ceil(extract(epoch FROM expires_at - now()) / 60)::int END AS "minutesLeft",
            COALESCE(status <> 'open' AND reader_hash = $2, false) AS mine,
            COALESCE(status = 'claimed' AND ${IS_OPEN} AND reader_hash = $2, false) AS late,
            COALESCE(status <> 'open' AND reader_hash = $2 AND reader_name IS NOT NULL, false) AS named,
            extended, page_offset AS "pageOffset",
            COALESCE(NOT ${IS_OPEN} AND reader_hash = $2 AND reader_name IS NULL AND NOT name_barred, false) AS "canName"
     FROM parts WHERE khatma_id = $1 ORDER BY n`,
    [khatma.id, secrets.reader ? hashSecret(secrets.reader) : null],
  )
  const done = parts.filter((part) => part.status === 'done').length
  const reading = parts.filter((part) => part.status === 'claimed').length
  return {
    slug,
    memorialSlug: khatma.memorial_slug,
    name: khatma.name,
    gender: khatma.gender,
    dua: khatma.dua,
    split: khatma.split,
    pagesPerPart: khatma.pages_per_part,
    holdMinutes: khatma.hold_minutes,
    targetDate: khatma.target_date,
    status: khatma.status,
    isOrganizer: khatma.is_organizer,
    canEdit: khatma.is_organizer && khatma.trusted,
    listing: khatma.listing,
    guarded: khatma.was_public && !khatma.is_organizer,
    parts,
    counts: { total: parts.length, done, reading, open: parts.length - done - reading },
  }
}

const versions = memo<string | null>(2000)

/**
 * A fingerprint of everything the khatma page shows. At most one query every few seconds per
 * khatma, however many people have it open. Null when there is no such khatma.
 */
export const boardVersion = (slug: string) =>
  versions.get(slug, 3_000, async () => {
    const [row] = await query<{ version: string }>(
      `SELECT md5(k.status || m.name || '|' || m.dua || '|' || string_agg(
                CASE WHEN ${IS_OPEN.replaceAll('status', 'p.status')} THEN '-' ELSE concat_ws('/', p.status, p.reader_name, p.expires_at) END,
                '|' ORDER BY p.n)) AS version
       FROM khatmas k JOIN memorials m ON m.id = k.memorial_id JOIN parts p ON p.khatma_id = k.id
       WHERE k.slug = $1 GROUP BY k.id, m.id`,
      [slug],
    )
    return row?.version ?? null
  })

/** The split decides how many pages a part has. Cheaper than loading the whole khatma. */
export async function getSplit(slug: string) {
  const [row] = await query<{ split: Split; pagesPerPart: number }>(
    'SELECT split, pages_per_part AS "pagesPerPart" FROM khatmas WHERE slug = $1',
    [slug],
  )
  return row ?? null
}

export type ClaimResult =
  | { ok: true }
  | { ok: false; reason: 'taken'; taken: { n: number; reader: string | null }[] }
  | { ok: false; reason: 'ended' | 'too_many' | 'not_found' }

/**
 * All or nothing. One claim at a time in a khatma, so of two people asking for the same part exactly
 * one gets it and the other is told who did. Taking back a part that ran out keeps the page.
 */
export function claimParts(slug: string, wanted: number[], name: string, readerSecret: string): Promise<ClaimResult> {
  return transaction(async (client) => {
    const [khatma] = await query<{ id: string; status: KhatmaStatus; split: Split; hold_minutes: number }>(
      'SELECT id, status, split, hold_minutes FROM khatmas WHERE slug = $1 FOR UPDATE',
      [slug],
      client,
    )
    if (!khatma) return { ok: false, reason: 'not_found' }
    if (khatma.status !== 'active') return { ok: false, reason: 'ended' }
    const hash = hashSecret(readerSecret)
    const rows = await query<{ n: number; open: boolean; mine: boolean; reader_name: string | null }>(
      `SELECT n, ${IS_OPEN} AS open, COALESCE(status = 'claimed' AND reader_hash = $3, false) AS mine, reader_name FROM parts
       WHERE khatma_id = $1 AND n = ANY($2::int[]) ORDER BY n FOR UPDATE`,
      [khatma.id, wanted, hash],
      client,
    )
    if (rows.length !== wanted.length) return { ok: false, reason: 'not_found' }
    // The answer to an earlier try can get lost on a bad connection: what is already theirs is not taken.
    if (rows.every((row) => !row.open && row.mine)) return { ok: true }
    const taken = rows.filter((row) => !row.open).map((row) => ({ n: row.n, reader: row.reader_name }))
    if (taken.length) return { ok: false, reason: 'taken', taken }

    const [held] = await query<{ count: number }>(
      `SELECT count(*)::int AS count FROM parts
       WHERE khatma_id = $1 AND reader_hash = $2 AND status = 'claimed' AND expires_at > now()`,
      [khatma.id, hash],
      client,
    )
    if (held!.count + wanted.length > MAX_HELD[khatma.split]) return { ok: false, reason: 'too_many' }
    await query(
      `UPDATE parts SET status = 'claimed', reader_name = $3, reader_hash = $4, name_barred = false, extended = false,
              page_offset = CASE WHEN reader_hash = $4 THEN page_offset ELSE 0 END, expires_at = now() + make_interval(mins => $5)
       WHERE khatma_id = $1 AND n = ANY($2::int[])`,
      [khatma.id, wanted, name, hash, khatma.hold_minutes],
      client,
    )
    return { ok: true }
  })
}

/**
 * Who may act on a claimed part: the reader who holds it, or the khatma's organizer.
 * A reader keeps the right after the time runs out, until somebody else takes the part.
 */
type Actor = { reader: string } | { organizer: string }

function actorCondition(actor: Actor): { sql: string; hash: Buffer } {
  return 'reader' in actor
    ? { sql: 'p.reader_hash = $3', hash: hashSecret(actor.reader) }
    : { sql: 'k.organizer_key_hash = $3', hash: hashSecret(actor.organizer) }
}

async function updateClaim(slug: string, n: number, actor: Actor, set: string, extra = '', values: unknown[] = []) {
  const who = actorCondition(actor)
  const rows = await query(
    `UPDATE parts p SET ${set} FROM khatmas k
     WHERE k.id = p.khatma_id AND k.slug = $1 AND k.status = 'active' AND p.n = $2
       AND p.status = 'claimed' AND ${who.sql} ${extra} RETURNING p.n`,
    [slug, n, who.hash, ...values],
  )
  return rows.length === 1
}

/** A reader can extend once; the organizer as often as needed. */
export const extendPart = (slug: string, n: number, actor: Actor) =>
  updateClaim(
    slug,
    n,
    actor,
    `expires_at = GREATEST(p.expires_at, now()) + make_interval(mins => k.hold_minutes)` +
      ('reader' in actor ? ', extended = true' : ''),
    'reader' in actor ? 'AND NOT p.extended' : '',
  )

export const releasePart = (slug: string, n: number, actor: Actor) =>
  updateClaim(
    slug,
    n,
    actor,
    `status = 'open', reader_name = NULL, reader_hash = NULL, name_barred = false, expires_at = NULL, extended = false, page_offset = 0`,
  )

export const savePage = (slug: string, n: number, reader: string, offset: number) =>
  updateClaim(slug, n, { reader }, 'page_offset = $4', '', [offset])

/** Marks a part as read. The khatma row is locked first so the last two finishers can't miss each other. */
export function finishPart(slug: string, n: number, reader: string): Promise<'finished' | 'completed' | null> {
  return transaction(async (client) => {
    const [khatma] = await query<{ id: string; status: KhatmaStatus }>(
      'SELECT id, status FROM khatmas WHERE slug = $1 FOR UPDATE',
      [slug],
      client,
    )
    if (!khatma) return null
    const hash = hashSecret(reader)
    // Pressed again because the first answer got lost: it is finished, not somebody else's.
    const [already] = await query(
      `SELECT n FROM parts WHERE khatma_id = $1 AND n = $2 AND status = 'done' AND reader_hash = $3`,
      [khatma.id, n, hash],
      client,
    )
    if (already) return khatma.status === 'completed' ? 'completed' : 'finished'
    if (khatma.status !== 'active') return null
    const updated = await query(
      `UPDATE parts SET status = 'done', done_at = now(), expires_at = NULL
       WHERE khatma_id = $1 AND n = $2 AND status = 'claimed' AND reader_hash = $3 RETURNING n`,
      [khatma.id, n, hash],
      client,
    )
    if (!updated.length) return null
    const [left] = await query<{ count: number }>(
      `SELECT count(*)::int AS count FROM parts WHERE khatma_id = $1 AND status <> 'done'`,
      [khatma.id],
      client,
    )
    if (left!.count > 0) return 'finished'
    await query(
      `UPDATE khatmas SET status = 'completed', ended_at = now(),
              readers = (SELECT count(DISTINCT (reader_hash, reader_name)) FROM parts WHERE khatma_id = $1)
       WHERE id = $1`,
      [khatma.id],
      client,
    )
    return 'completed'
  })
}

export async function closeKhatma(slug: string, organizer: string) {
  const rows = await query(
    `UPDATE khatmas SET status = 'closed', ended_at = now()
     WHERE slug = $1 AND organizer_key_hash = $2 AND status = 'active' RETURNING id`,
    [slug, hashSecret(organizer)],
  )
  return rows.length === 1
}

/** A khatma on the public page, or on its way there, has to be approved again with its new text. */
export function updateDetails(slug: string, organizer: string, { name, gender, dua }: DetailsInput): Promise<boolean> {
  return transaction(async (client) => {
    const [memorial] = await query<{ id: string }>(
      `UPDATE memorials m SET name = $3, gender = $4, dua = $5 FROM khatmas k
       WHERE k.memorial_id = m.id AND k.slug = $1 AND k.organizer_key_hash = $2 AND k.trusted RETURNING m.id`,
      [slug, hashSecret(organizer), name, gender, dua],
      client,
    )
    if (!memorial) return false
    await query(
      `UPDATE khatmas SET listing_rev = listing_rev + 1, listing = CASE listing WHEN 'public' THEN 'waiting' ELSE listing END WHERE memorial_id = $1`,
      [memorial.id],
      client,
    )
    return true
  })
}

/** A name nobody can see any more is not kept: claims that ran out a month ago become plain open parts. */
export const forgetOldClaims = () =>
  query(
    `UPDATE parts SET status = 'open', reader_name = NULL, reader_hash = NULL, name_barred = false, expires_at = NULL, extended = false, page_offset = 0
     WHERE (khatma_id, n) IN (SELECT khatma_id, n FROM parts WHERE status = 'claimed' AND expires_at < now() - interval '30 days' LIMIT 5000 FOR UPDATE SKIP LOCKED)`,
  )

/** An unread khatma is kept this long, or until the day it was meant to end if that is later. */
export const UNREAD_DAYS = 90

/**
 * Erases khatmas that nobody read a part of or is reading now, and people's pages with nothing left
 * on them. Locks go from the person to the khatma, as everywhere, and only then is it checked that
 * nobody claimed a part in the meantime.
 */
export function forgetUnread(): Promise<number> {
  const unread = `k.created_at < now() - interval '${UNREAD_DAYS} days' AND (k.target_date IS NULL OR k.target_date < current_date)
    AND NOT EXISTS (SELECT 1 FROM parts p WHERE p.khatma_id = k.id AND p.status <> 'open')`
  return transaction(async (client) => {
    const memorials = await query<{ id: string }>(
      `SELECT m.id FROM memorials m WHERE EXISTS (SELECT 1 FROM khatmas k WHERE k.memorial_id = m.id AND ${unread})
       ORDER BY m.id LIMIT 100 FOR UPDATE SKIP LOCKED`,
      [],
      client,
    )
    if (!memorials.length) return 0
    const ids = [memorials.map((row) => row.id)]
    await query('SELECT 1 FROM khatmas WHERE memorial_id = ANY($1::uuid[]) ORDER BY id FOR UPDATE', ids, client)
    const gone = await query(`DELETE FROM khatmas k WHERE k.memorial_id = ANY($1::uuid[]) AND ${unread} RETURNING k.id`, ids, client)
    await query('DELETE FROM memorials m WHERE m.id = ANY($1::uuid[]) AND NOT EXISTS (SELECT 1 FROM khatmas WHERE memorial_id = m.id)', ids, client)
    return gone.length
  })
}

/** Erases a khatma, and the person's page with it when no other khatma is left there. */
export function deleteKhatma(slug: string, organizer: string): Promise<boolean> {
  return transaction(async (client) => {
    // Locked first, so nobody can start another khatma on a page that is being erased.
    const [memorial] = await query<{ id: string }>(
      `SELECT m.id FROM memorials m JOIN khatmas k ON k.memorial_id = m.id
       WHERE k.slug = $1 AND k.organizer_key_hash = $2 FOR UPDATE OF m`,
      [slug, hashSecret(organizer)],
      client,
    )
    if (!memorial) return false
    const deleted = await query('DELETE FROM khatmas WHERE slug = $1 AND memorial_id = $2 RETURNING id', [slug, memorial.id], client)
    await query('DELETE FROM memorials m WHERE m.id = $1 AND NOT EXISTS (SELECT 1 FROM khatmas WHERE memorial_id = m.id)', [memorial.id], client)
    return deleted.length === 1
  })
}

/** The khatma $1, locked before its parts are: a claim does the same, so the two can't wait for each other for ever. */
const LOCKED = '(SELECT id, organizer_key_hash FROM khatmas WHERE slug = $1 FOR UPDATE)'

/** Erases a reader's own name from a khatma. Their parts stay theirs and still count. */
export async function removeOwnName(slug: string, reader: string) {
  const rows = await query(
    `UPDATE parts p SET reader_name = NULL FROM ${LOCKED} k
     WHERE k.id = p.khatma_id AND p.reader_hash = $2 AND p.reader_name IS NOT NULL RETURNING p.n`,
    [slug, hashSecret(reader)],
  )
  return rows.length > 0
}

/** Puts a name on a reader's own parts that have none, unless the organizer took it off. */
export async function addOwnName(slug: string, reader: string, name: string) {
  const rows = await query(
    `UPDATE parts p SET reader_name = $3 FROM ${LOCKED} k
     WHERE k.id = p.khatma_id AND p.reader_hash = $2 AND p.reader_name IS NULL AND NOT p.name_barred
       AND (p.status = 'done' OR p.expires_at > now()) RETURNING p.n`,
    [slug, hashSecret(reader), name],
  )
  return rows.length > 0
}

/** Gives everything one reader key holds in a khatma to another, when both belong to the same person. */
export const moveClaims = (slug: string, from: string, to: string) =>
  query(
    `UPDATE parts p SET reader_hash = $3 FROM ${LOCKED} k WHERE k.id = p.khatma_id AND p.reader_hash = $2`,
    [slug, hashSecret(from), hashSecret(to)],
  )

/** The organizer erases one name from every part that carries it. Its readers can't put it back, except the organizer (`own`). */
export async function removeName(slug: string, organizer: string, name: string, own?: string) {
  const rows = await query(
    `UPDATE parts p SET reader_name = NULL, name_barred = p.reader_hash IS DISTINCT FROM $4::bytea FROM ${LOCKED} k
     WHERE k.id = p.khatma_id AND k.organizer_key_hash = $2 AND p.reader_name = $3 RETURNING p.n`,
    [slug, hashSecret(organizer), name, own ? hashSecret(own) : null],
  )
  return rows.length > 0
}

export async function isOrganizerKey(slug: string, key: string) {
  const rows = await query('SELECT 1 FROM khatmas WHERE slug = $1 AND organizer_key_hash = $2', [slug, hashSecret(key)])
  return rows.length === 1
}

/** Whether this key holds or finished a part here, even one whose time ran out. */
export async function isReaderKey(slug: string, key: string) {
  const rows = await query(
    `SELECT 1 FROM parts p JOIN khatmas k ON k.id = p.khatma_id WHERE k.slug = $1 AND p.reader_hash = $2 AND p.status <> 'open' LIMIT 1`,
    [slug, hashSecret(key)],
  )
  return rows.length === 1
}

export type MemorialView = {
  slug: string
  name: string
  gender: 'm' | 'f'
  dua: string
  running: Running[]
  /** All finished khatmas, not only the ones on this page. */
  total: number
  /** One page of them, newest page first, each page oldest to newest. */
  completed: { slug: string; endedAt: Date; readers: number }[]
  /** Which one `completed[0]` is, counting from 1. */
  first: number
  page: number
  pages: number
}

export const MEMORIAL_PAGE_SIZE = 60

export type Running = { slug: string; listing: Listing; total: number; done: number; reading: number; open: number }

/** Every khatma being read for this person now, oldest first. */
export const runningKhatmas = (memorialSlug: string) =>
  query<Running>(
    `SELECT k.slug, k.listing, count(*)::int AS total,
            count(*) FILTER (WHERE p.status = 'done')::int AS done,
            count(*) FILTER (WHERE p.status = 'claimed' AND p.expires_at > now())::int AS reading,
            count(*) FILTER (WHERE ${IS_OPEN.replaceAll('status', 'p.status')})::int AS open
     FROM memorials m JOIN khatmas k ON k.memorial_id = m.id JOIN parts p ON p.khatma_id = k.id
     WHERE m.slug = $1 AND k.status = 'active' GROUP BY k.id ORDER BY k.created_at, k.id`,
    [memorialSlug],
  )

/** The ones this visitor may be told about: a link strangers have had must not lead them to the family's private khatmas. */
export const visibleFrom = (khatma: Pick<KhatmaView, 'guarded'>, running: Running[]) =>
  khatma.guarded ? running.filter((other) => other.listing === 'public') : running

/** The one to send a new reader to: the first with a part left. */
export const withRoom = (running: Running[]) => running.find((khatma) => khatma.open > 0)?.slug ?? null

export async function getMemorial(slug: string, askedPage = 1): Promise<MemorialView | null> {
  const [memorial] = await query<Pick<MemorialView, 'slug' | 'name' | 'gender' | 'dua' | 'total'> & { id: string }>(
    `SELECT m.id, m.slug, m.name, m.gender, m.dua,
            (SELECT count(*)::int FROM khatmas k WHERE k.memorial_id = m.id AND k.status = 'completed') AS total
     FROM memorials m WHERE m.slug = $1`,
    [slug],
  )
  if (!memorial) return null
  const { id, ...view } = memorial
  const pages = Math.max(1, Math.ceil(view.total / MEMORIAL_PAGE_SIZE))
  const page = Math.min(Math.max(1, askedPage), pages)
  const completed = await query<MemorialView['completed'][number]>(
    `SELECT slug, ended_at AS "endedAt", COALESCE(readers, 0) AS readers FROM khatmas
     WHERE memorial_id = $1 AND status = 'completed' ORDER BY ended_at DESC, id LIMIT $2 OFFSET $3`,
    [id, MEMORIAL_PAGE_SIZE, (page - 1) * MEMORIAL_PAGE_SIZE],
  )
  const first = view.total - (page - 1) * MEMORIAL_PAGE_SIZE - completed.length + 1
  return { ...view, running: await runningKhatmas(slug), completed: completed.reverse(), first, page, pages }
}
