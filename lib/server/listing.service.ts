import 'server-only'
import type { Split } from '@/lib/quran/splits'
import { query } from './db'
import { memo } from './memo'
import { hashSecret } from './tokens'

/** private: only by link. waiting: its creator asked for the public page. refused: the answer was no. */
export type Listing = 'private' | 'waiting' | 'public' | 'refused'

/** Puts a khatma forward for the public page, or takes it off. Only the family may offer the name to strangers. */
export async function askListing(slug: string, organizer: string, wanted: boolean): Promise<boolean> {
  const rows = await query(
    `UPDATE khatmas SET listing_rev = listing_rev + 1,
            listing = CASE WHEN NOT $3 THEN 'private' WHEN listing = 'public' THEN 'public' ELSE 'waiting' END
     WHERE slug = $1 AND organizer_key_hash = $2 AND status = 'active' AND (trusted OR NOT $3) RETURNING id`,
    [slug, hashSecret(organizer), wanted],
  )
  pages.clear()
  return rows.length === 1
}

export type OpenKhatma = { slug: string; name: string; dua: string; split: Split; counts: { total: number; done: number; reading: number; open: number } }
export const OPEN_PAGE_SIZE = 24
const pages = memo<{ khatmas: OpenKhatma[]; more: boolean }>(200)

/** Approved khatmas that still have a part to claim, newest first. Shared by all visitors for ten seconds. */
export const openKhatmas = (page: number) =>
  pages.get(String(page), 10_000, async () => {
    const rows = await query<Omit<OpenKhatma, 'counts'> & { total: number; done: number; reading: number }>(
      `SELECT k.slug, m.name, m.dua, k.split, p.total, p.done, p.reading
       FROM khatmas k JOIN memorials m ON m.id = k.memorial_id
       CROSS JOIN LATERAL (
         SELECT count(*)::int AS total, count(*) FILTER (WHERE status = 'done')::int AS done,
                count(*) FILTER (WHERE status = 'claimed' AND expires_at > now())::int AS reading
         FROM parts WHERE khatma_id = k.id) p
       WHERE k.listing = 'public' AND k.status = 'active' AND p.done + p.reading < p.total
       ORDER BY k.created_at DESC, k.id LIMIT $1 OFFSET $2`,
      [OPEN_PAGE_SIZE + 1, (page - 1) * OPEN_PAGE_SIZE],
    )
    return {
      more: rows.length > OPEN_PAGE_SIZE,
      khatmas: rows.slice(0, OPEN_PAGE_SIZE).map(({ total, done, reading, ...row }) => ({ ...row, counts: { total, done, reading, open: total - done - reading } })),
    }
  })

export type ReviewItem = { slug: string; rev: number; name: string; dua: string; readers: string[] }
export const REVIEW_SIZE = 100

/** Oldest first, so nobody waits behind newer ones. */
export async function toReview(listing: 'waiting' | 'public'): Promise<{ items: ReviewItem[]; total: number }> {
  const items = await query<ReviewItem>(
    `SELECT k.slug, k.listing_rev AS rev, m.name, m.dua,
            ARRAY(SELECT DISTINCT reader_name FROM parts WHERE khatma_id = k.id AND status <> 'open' AND reader_name IS NOT NULL ORDER BY 1) AS readers
     FROM khatmas k JOIN memorials m ON m.id = k.memorial_id
     WHERE k.listing = $1 AND k.status = 'active' ORDER BY k.created_at, k.id LIMIT $2`,
    [listing, REVIEW_SIZE],
  )
  const [count] = await query<{ total: number }>(`SELECT count(*)::int AS total FROM khatmas WHERE listing = $1 AND status = 'active'`, [listing])
  return { items, total: count!.total }
}

/**
 * Answers many at once and says how many it changed. One whose text changed after the page was
 * opened keeps waiting: nobody has read the new text yet.
 */
export async function review(seen: { slug: string; rev: number }[], answer: 'public' | 'refused'): Promise<number> {
  const rows = await query(
    `UPDATE khatmas k SET listing = $3, was_public = k.was_public OR $3 = 'public', listing_rev = k.listing_rev + 1
     FROM unnest($1::text[], $2::int[]) AS seen (slug, rev)
     WHERE k.slug = seen.slug AND k.listing_rev = seen.rev AND k.status = 'active' AND k.listing = ANY($4::text[]) RETURNING k.id`,
    [seen.map((s) => s.slug), seen.map((s) => s.rev), answer, answer === 'public' ? ['waiting'] : ['waiting', 'public']],
  )
  pages.clear()
  return rows.length
}
