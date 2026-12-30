import 'server-only'
import { query, transaction } from './db'
import type { KhatmaStatus } from './khatma.service'

/** A reported page: one khatma (k), or a person's page with every khatma on it (m). Without a kind, whichever has this id. */
export type Page = { kind?: 'k' | 'm'; slug: string }
export type Found = {
  kind: 'k' | 'm'
  slug: string
  name: string
  dua: string
  /** The khatmas that go when the page is removed. */
  khatmas: { slug: string; status: KhatmaStatus }[]
  /** The person's own page goes too, because nothing else is on it. */
  whole: boolean
  names: string[]
}

const PLACE = `memorials m JOIN khatmas k ON k.memorial_id = m.id
  WHERE (($2::text IS DISTINCT FROM 'm' AND k.slug = $1) OR ($2::text IS DISTINCT FROM 'k' AND m.slug = $1))`

/** What is on a page, to read before anything is removed. */
export async function lookUp({ kind, slug }: Page): Promise<Found | null> {
  const rows = await query<{ slug: string; status: KhatmaStatus; name: string; dua: string; is_memorial: boolean; total: number; names: string[] }>(
    `SELECT k.slug, k.status, m.name, m.dua, m.slug = $1 AS is_memorial,
            (SELECT count(*)::int FROM khatmas WHERE memorial_id = m.id) AS total,
            ARRAY(SELECT DISTINCT reader_name FROM parts WHERE khatma_id = k.id AND reader_name IS NOT NULL) AS names
     FROM ${PLACE} ORDER BY k.created_at, k.id`,
    [slug, kind ?? null],
  )
  const [first] = rows
  if (!first) return null
  return {
    kind: first.is_memorial ? 'm' : 'k',
    slug,
    name: first.name,
    dua: first.dua,
    khatmas: rows.map((row) => ({ slug: row.slug, status: row.status })),
    whole: rows.length === first.total,
    names: [...new Set(rows.flatMap((row) => row.names))].sort((a, b) => a.localeCompare(b, 'ar')),
  }
}

/** Erases the page for good. */
export function removePage({ kind, slug }: Page): Promise<boolean> {
  return transaction(async (client) => {
    const locked = await query<{ memorial: string; khatma: string }>(
      `SELECT m.id AS memorial, k.id AS khatma FROM ${PLACE} FOR UPDATE OF m`, [slug, kind ?? null], client)
    if (!locked.length) return false
    await query('DELETE FROM khatmas WHERE id = ANY($1::uuid[])', [locked.map((row) => row.khatma)], client)
    await query('DELETE FROM memorials m WHERE id = $1 AND NOT EXISTS (SELECT 1 FROM khatmas WHERE memorial_id = m.id)', [locked[0]!.memorial], client)
    return true
  })
}

/** Takes one reader's name off the page. What they read still counts, and they can't put the name back. */
export async function removeReaderName({ kind, slug }: Page, name: string): Promise<boolean> {
  const rows = await query(
    `UPDATE parts p SET reader_name = NULL, name_barred = true
     FROM (SELECT k.id FROM ${PLACE} ORDER BY k.id FOR UPDATE OF k) k
     WHERE p.khatma_id = k.id AND p.reader_name = $3 RETURNING p.n`,
    [slug, kind ?? null, name],
  )
  return rows.length > 0
}
