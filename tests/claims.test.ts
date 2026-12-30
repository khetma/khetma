// Runs against a real, separate Postgres database: TEST_DATABASE_URL. Its tables are emptied first.
import pg from 'pg'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import type * as Accounts from '@/lib/server/account.service'
import type * as Service from '@/lib/server/khatma.service'
import type * as Listing from '@/lib/server/listing.service'
import type * as Session from '@/lib/server/session'
import { newSecret } from '@/lib/server/tokens'

const url = process.env.TEST_DATABASE_URL

/** One browser: its cookies, which the code under test reads and writes through next/headers. */
type Browser = Map<string, string>
let browser: Browser = new Map()
vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) => (browser.has(name) ? { name, value: browser.get(name)! } : undefined),
    getAll: () => [...browser].map(([name, value]) => ({ name, value })),
    set: (name: string, value: string) => void browser.set(name, value),
    delete: (name: string) => void browser.delete(name),
  }),
}))

describe.skipIf(!url)('claims', () => {
  let service: typeof Service
  let db: pg.Client

  beforeAll(async () => {
    if (!/test/.test(new URL(url!).pathname)) throw new Error('TEST_DATABASE_URL must name a test database')
    process.env.DATABASE_URL = url
    db = new pg.Client({ connectionString: url })
    await db.connect()
    await db.query('TRUNCATE memorials, accounts, rate_limits CASCADE')
    service = await import('@/lib/server/khatma.service')
  })
  afterAll(() => db.end())

  const create = (extra: Partial<Parameters<typeof Service.createKhatma>[0]> = {}) =>
    service.createKhatma(
      { listed: false, name: 'محمود', gender: 'm', dua: '', split: 'juz', pagesPerPart: 1, holdMinutes: 2880, targetDate: null, ...extra },
    )
  const expire = (slug: string) =>
    db.query(`UPDATE parts SET expires_at = now() - interval '1 minute' FROM khatmas k
              WHERE k.id = khatma_id AND k.slug = $1 AND parts.status = 'claimed'`, [slug])
  const part = async (slug: string, n: number, reader?: string) => (await service.getKhatma(slug, { reader }))!.parts[n - 1]!

  it('gives a part to exactly one of many people asking at once', async () => {
    const { slug } = await create()
    const results = await Promise.all(Array.from({ length: 20 }, (_, i) => service.claimParts(slug, [5], `قارئ ${i}`, newSecret())))
    expect(results.filter((r) => r.ok)).toHaveLength(1)
    const winner = (await part(slug, 5)).reader
    for (const result of results) if (!result.ok) expect(result).toEqual({ ok: false, reason: 'taken', taken: [{ n: 5, reader: winner }] })
  })

  it('claims several parts together or none, without deadlocks', async () => {
    const { slug } = await create()
    const results = await Promise.all([
      service.claimParts(slug, [1, 2, 3], 'أحمد', newSecret()),
      service.claimParts(slug, [3, 2, 1], 'منى', newSecret()),
      service.claimParts(slug, [3, 4], 'زياد', newSecret()),
    ])
    const { counts, parts } = (await service.getKhatma(slug))!
    expect(counts.reading).toBe(results[2]!.ok ? 2 : 3)
    expect(new Set(parts.filter((p) => p.status === 'claimed').map((p) => p.reader)).size).toBe(1)
  })

  it('opens a part again when its time runs out, and lets a late reader finish until someone takes it', async () => {
    const { slug } = await create()
    const [late, next] = [newSecret(), newSecret()]
    await service.claimParts(slug, [1, 2], 'أحمد', late)
    await expire(slug)
    expect(await part(slug, 1, late)).toMatchObject({ status: 'open', reader: null, minutesLeft: null })
    expect(await service.finishPart(slug, 1, late)).toBe('finished')
    expect((await service.claimParts(slug, [2], 'منى', next)).ok).toBe(true)
    expect(await service.finishPart(slug, 2, late)).toBeNull()
    expect(await part(slug, 2)).toMatchObject({ status: 'claimed', reader: 'منى' })
  })

  it('keeps the page of a reader who is late, and their right to read on', async () => {
    const { slug } = await create()
    const reader = newSecret()
    await service.claimParts(slug, [1], 'أحمد', reader)
    await service.savePage(slug, 1, reader, 7)
    await expire(slug)
    expect(await part(slug, 1, reader)).toMatchObject({ status: 'open', late: true, named: true, pageOffset: 7 })
    expect(await part(slug, 1, newSecret())).toMatchObject({ late: false, named: false })
    expect(await service.isReaderKey(slug, reader)).toBe(true)
    expect(await service.isReaderKey(slug, newSecret())).toBe(false)
    await service.claimParts(slug, [1], 'أحمد', reader)
    expect(await part(slug, 1, reader)).toMatchObject({ status: 'claimed', late: false, pageOffset: 7 })
    await expire(slug)
    await service.claimParts(slug, [1], 'منى', newSecret())
    expect((await part(slug, 1)).pageOffset).toBe(0)
  })

  it('erases khatmas nobody read a part of after 90 days, and no others', async () => {
    const age = (slug: string, days: number) => db.query(`UPDATE khatmas SET created_at = now() - make_interval(days => $2) WHERE slug = $1`, [slug, days])
    const [unread, young, planned, reading, read, mixed] = await Promise.all([create(), create(), create({ targetDate: '2999-01-01' }), create(), create(), create()])
    const reader = newSecret()
    await service.claimParts(reading.slug, [1], 'أحمد', reader)
    await service.claimParts(read.slug, [1], 'أحمد', reader)
    await service.finishPart(read.slug, 1, reader)
    const { memorialSlug } = (await service.getKhatma(mixed.slug))!
    const second = (await service.startAnother(memorialSlug, { organizers: [mixed.organizerKey] }))!
    for (const { slug } of [unread, planned, reading, read, mixed]) await age(slug, 91)
    await age(young.slug, 89)
    const page = (await service.getKhatma(unread.slug))!.memorialSlug
    expect(await service.forgetUnread()).toBe(2)
    for (const { slug } of [unread, mixed]) expect(await service.getKhatma(slug)).toBeNull()
    for (const { slug } of [young, planned, reading, read, second]) expect(await service.getKhatma(slug)).not.toBeNull()
    expect(await service.getMemorial(page)).toBeNull()
    expect(await service.getMemorial(memorialSlug)).not.toBeNull()
    expect(await service.forgetUnread()).toBe(0)
  })

  it('never erases an old khatma that somebody is claiming at that moment', async () => {
    for (let i = 0; i < 15; i++) {
      const { slug } = await create()
      await db.query(`UPDATE khatmas SET created_at = now() - interval '91 days' WHERE slug = $1`, [slug])
      const [claim] = await Promise.all([service.claimParts(slug, [1], 'أحمد', newSecret()), service.forgetUnread()])
      if (claim.ok) expect(await service.getKhatma(slug)).not.toBeNull()
    }
  })

  it('removes a reported name or page, and nothing around it', async () => {
    const moderation = await import('@/lib/server/moderation.service')
    const first = await create()
    const { memorialSlug } = (await service.getKhatma(first.slug))!
    const second = (await service.startAnother(memorialSlug, { organizers: [first.organizerKey] }))!
    const other = await create()
    const reader = newSecret()
    for (const { slug } of [first, second, other]) await service.claimParts(slug, [1], 'سيئ', reader)
    await service.claimParts(first.slug, [2], 'منى', newSecret())
    expect(await moderation.lookUp({ slug: 'zzzzzzzzzzzz' })).toBeNull()
    expect(await moderation.lookUp({ kind: 'm', slug: first.slug })).toBeNull()
    expect(await moderation.lookUp({ slug: first.slug })).toMatchObject({ kind: 'k', whole: false, names: ['سيئ', 'منى'] })
    expect(await moderation.lookUp({ kind: 'm', slug: memorialSlug })).toMatchObject({ kind: 'm', whole: true, khatmas: [{ slug: first.slug }, { slug: second.slug }] })
    expect(await moderation.removeReaderName({ kind: 'k', slug: first.slug }, 'سيئ')).toBe(true)
    expect(await part(first.slug, 1, reader)).toMatchObject({ status: 'claimed', reader: null, canName: false })
    expect(await part(second.slug, 1)).toMatchObject({ reader: 'سيئ' })
    expect(await moderation.removePage({ kind: 'k', slug: first.slug })).toBe(true)
    expect(await service.getKhatma(first.slug)).toBeNull()
    expect(await service.getKhatma(second.slug)).not.toBeNull()
    expect(await moderation.removePage({ kind: 'm', slug: memorialSlug })).toBe(true)
    expect(await service.getKhatma(second.slug)).toBeNull()
    expect(await service.getMemorial(memorialSlug)).toBeNull()
    expect(await part(other.slug, 1)).toMatchObject({ reader: 'سيئ' })
    expect(await moderation.removePage({ kind: 'k', slug: first.slug })).toBe(false)
  })

  it('forgets the name on a claim that ran out a month ago', async () => {
    const { slug } = await create()
    await service.claimParts(slug, [1, 2], 'أحمد', newSecret())
    await db.query(`UPDATE parts SET expires_at = now() - interval '31 days' FROM khatmas k WHERE k.id = khatma_id AND k.slug = $1 AND n = 1`, [slug])
    await service.forgetOldClaims()
    const { rows } = await db.query('SELECT reader_name, reader_hash FROM parts p JOIN khatmas k ON k.id = p.khatma_id WHERE k.slug = $1 AND n < 3 ORDER BY n', [slug])
    expect(rows[0]).toEqual({ reader_name: null, reader_hash: null })
    expect(rows[1].reader_name).toBe('أحمد')
  })

  it('answers the same when somebody tries again after losing the first answer', async () => {
    const { slug } = await create({ split: 'custom', pagesPerPart: 40 })
    const total = (await service.getKhatma(slug))!.counts.total
    const all = Array.from({ length: total }, (_, i) => i + 1)
    const [first, rest, other] = [newSecret(), newSecret(), newSecret()]
    expect(await service.claimParts(slug, [1], 'أحمد', first)).toEqual({ ok: true })
    const { minutesLeft } = await part(slug, 1)
    expect(await service.claimParts(slug, [1], 'أحمد', first)).toEqual({ ok: true })
    expect((await part(slug, 1)).minutesLeft).toBe(minutesLeft)
    expect((await service.claimParts(slug, [1], 'منى', other)).ok).toBe(false)
    expect(await service.finishPart(slug, 1, first)).toBe('finished')
    expect(await service.finishPart(slug, 1, first)).toBe('finished')
    expect(await service.finishPart(slug, 1, other)).toBeNull()
    expect((await service.claimParts(slug, [1], 'أحمد', first)).ok).toBe(false)
    for (const n of all.slice(1)) {
      await service.claimParts(slug, [n], 'منى', rest)
      await service.finishPart(slug, n, rest)
    }
    expect(await service.finishPart(slug, total, rest)).toBe('completed')
    expect(await service.finishPart(slug, 1, other)).toBeNull()
  })

  it('lets only the holder or the organizer touch a claim', async () => {
    const { slug, organizerKey } = await create()
    const other = await create()
    const reader = newSecret()
    await service.claimParts(slug, [7], 'أحمد', reader)
    for (const actor of [{ reader: newSecret() }, { organizer: newSecret() }, { organizer: other.organizerKey }, { organizer: reader }]) {
      expect(await service.releasePart(slug, 7, actor)).toBe(false)
      expect(await service.extendPart(slug, 7, actor)).toBe(false)
    }
    expect(await service.finishPart(slug, 7, newSecret())).toBeNull()
    expect(await service.savePage(slug, 7, newSecret(), 3)).toBe(false)
    expect(await part(slug, 7, reader)).toMatchObject({ status: 'claimed', mine: true, pageOffset: 0 })
    expect((await part(slug, 7)).mine).toBe(false)
    expect(await service.releasePart(slug, 7, { organizer: organizerKey })).toBe(true)
    expect((await part(slug, 7)).status).toBe('open')
  })

  it('lets a reader extend once and the organizer again', async () => {
    const { slug, organizerKey } = await create()
    const reader = newSecret()
    await service.claimParts(slug, [1], 'أحمد', reader)
    expect(await service.extendPart(slug, 1, { reader })).toBe(true)
    expect(await service.extendPart(slug, 1, { reader })).toBe(false)
    expect(await service.extendPart(slug, 1, { organizer: organizerKey })).toBe(true)
    expect((await part(slug, 1)).minutesLeft).toBe(3 * 2880)
  })

  it('limits how many parts one person holds', async () => {
    const { slug } = await create()
    const reader = newSecret()
    expect((await service.claimParts(slug, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 'أحمد', reader)).ok).toBe(true)
    expect(await service.claimParts(slug, [11], 'أحمد', reader)).toEqual({ ok: false, reason: 'too_many' })
    expect(await service.claimParts(slug, [31], 'أحمد', newSecret())).toEqual({ ok: false, reason: 'not_found' })
  })

  it('completes once when the last two readers finish together', async () => {
    const { slug } = await create({ split: 'custom', pagesPerPart: 40 })
    const total = (await service.getKhatma(slug))!.counts.total
    const readers = Array.from({ length: total }, newSecret)
    await Promise.all(readers.map((reader, i) => service.claimParts(slug, [i + 1], `قارئ ${i}`, reader)))
    const results = await Promise.all(readers.map((reader, i) => service.finishPart(slug, i + 1, reader)))
    expect(results.filter((r) => r === 'completed')).toHaveLength(1)
    expect(results.filter((r) => r === 'finished')).toHaveLength(total - 1)
    const khatma = (await service.getKhatma(slug))!
    expect(khatma.status).toBe('completed')
    const memorial = (await service.getMemorial(khatma.memorialSlug))!
    expect(memorial).toMatchObject({ running: [], completed: [{ slug, readers: total }] })

    // Two relatives press "start another" at the same moment.
    const started = await Promise.all([service.startAnother(memorial.slug), service.startAnother(memorial.slug)])
    expect(started.filter(Boolean)).toHaveLength(1)
    expect((await service.getKhatma(started.find(Boolean)!.slug))!.counts.total).toBe(total)
  })

  it('runs several khatmas for one person: the organizer any time, others once it is full', async () => {
    const { slug, organizerKey } = await create({ split: 'custom', pagesPerPart: 40, targetDate: '2999-01-01' })
    const { memorialSlug, counts } = (await service.getKhatma(slug))!
    const all = Array.from({ length: counts.total }, (_, i) => i + 1)
    expect(await service.startAnother(memorialSlug, { from: slug, organizers: [newSecret()] })).toBeNull()
    // A key only counts for its own khatma, and only for the person it was made for.
    const stranger = await create()
    expect(await service.startAnother(memorialSlug, { from: stranger.slug, organizers: [stranger.organizerKey] })).toBeNull()
    const second = (await service.startAnother(memorialSlug, { from: slug, organizers: [organizerKey] }))!
    expect(await service.getKhatma(second.slug)).toMatchObject({ memorialSlug, split: 'custom', targetDate: '2999-01-01', counts: { open: counts.total } })
    for (const n of all) await service.claimParts(slug, [n], 'أحمد', newSecret())
    let running = await service.runningKhatmas(memorialSlug)
    expect(running).toMatchObject([{ slug, open: 0, reading: counts.total }, { slug: second.slug, open: counts.total }])
    expect(service.withRoom(running)).toBe(second.slug)
    expect(await service.startAnother(memorialSlug)).toBeNull()
    for (const n of all) await service.claimParts(second.slug, [n], 'منى', newSecret())
    // Everything is taken: two relatives press at once, and one khatma is started.
    const started = await Promise.all([service.startAnother(memorialSlug), service.startAnother(memorialSlug)])
    expect(started.filter(Boolean)).toHaveLength(1)
    // A claim that ran out is room again.
    await expire(slug)
    running = await service.runningKhatmas(memorialSlug)
    expect(running[0]).toMatchObject({ slug, open: counts.total, reading: 0 })
    // Strangers can use up their own places, never the family's.
    const TAKEN = `status = 'claimed', reader_hash = sha256('x'), expires_at = now() + interval '1 day'`
    await db.query(`UPDATE parts SET ${TAKEN} FROM khatmas k JOIN memorials m ON m.id = k.memorial_id WHERE k.id = khatma_id AND m.slug = $1`, [memorialSlug])
    const more = async (n: number, how?: Parameters<typeof service.startAnother>[1]) => {
      for (let i = 0; i < n; i++) {
        const next = (await service.startAnother(memorialSlug, how))!
        await db.query(`UPDATE parts SET ${TAKEN} FROM khatmas k WHERE k.id = khatma_id AND k.slug = $1`, [next.slug])
      }
    }
    await more(service.MAX_RUNNING - running.length)
    expect(await service.startAnother(memorialSlug)).toBeNull()
    await more(service.MAX_RUNNING, { from: slug, organizers: [organizerKey] })
    expect(await service.startAnother(memorialSlug, { from: slug, organizers: [organizerKey] })).toBeNull()
  })

  it('changes the fingerprint when a part changes hands, and only then', async () => {
    const { slug } = await create()
    const version = async () => {
      // Skips the few seconds the answer is remembered for.
      vi.setSystemTime(Date.now() + 10_000)
      return service.boardVersion(slug)
    }
    vi.useFakeTimers({ toFake: ['Date'] })
    try {
      const reader = newSecret()
      const seen = [await version()]
      expect(await version()).toBe(seen[0])
      await service.claimParts(slug, [4], 'أحمد', reader)
      seen.push(await version())
      await service.savePage(slug, 4, reader, 3)
      expect(await version()).toBe(seen[1])
      await service.extendPart(slug, 4, { reader })
      seen.push(await version())
      await service.finishPart(slug, 4, reader)
      seen.push(await version())
      expect(new Set(seen).size).toBe(4)
      expect(await service.boardVersion('222222222222')).toBeNull()
    } finally {
      vi.useRealTimers()
    }
  })

  it('splits a long list of finished khatmas into pages', async () => {
    const { slug } = await create()
    const { memorialSlug } = (await service.getKhatma(slug))!
    await db.query(
      `INSERT INTO khatmas (memorial_id, slug, split, hold_minutes, organizer_key_hash, status, ended_at, readers)
       SELECT m.id, 'old' || i, 'juz', 2880, '', 'completed', now() - make_interval(days => 200 - i), i
       FROM memorials m, generate_series(1, 130) i WHERE m.slug = $1`,
      [memorialSlug],
    )
    const page = async (n: number) => (await service.getMemorial(memorialSlug, n))!
    expect(await page(1)).toMatchObject({ total: 130, pages: 3, page: 1, first: 71, running: [{ slug }] })
    expect((await page(1)).completed.at(-1)).toMatchObject({ slug: 'old130', readers: 130 })
    expect(await page(3)).toMatchObject({ page: 3, first: 1 })
    expect((await page(3)).completed.map((k) => k.slug)).toEqual(Array.from({ length: 10 }, (_, i) => `old${i + 1}`))
    expect((await page(99)).page).toBe(3)
  })

  it('stops everything once the organizer closes it', async () => {
    const { slug, organizerKey } = await create()
    const reader = newSecret()
    await service.claimParts(slug, [1], 'أحمد', reader)
    expect(await service.closeKhatma(slug, newSecret())).toBe(false)
    expect(await service.closeKhatma(slug, organizerKey)).toBe(true)
    expect(await service.claimParts(slug, [2], 'منى', newSecret())).toEqual({ ok: false, reason: 'ended' })
    expect(await service.finishPart(slug, 1, reader)).toBeNull()
  })

  it('lets only the first organizer correct the name, everywhere it shows', async () => {
    const first = await create({ split: 'custom', pagesPerPart: 40 })
    const details = { name: 'محمود حسن', gender: 'm' as const, dua: 'اللهم اغفر له' }
    expect(await service.updateDetails(first.slug, newSecret(), details)).toBe(false)
    expect(await service.updateDetails(first.slug, first.organizerKey, details)).toBe(true)
    const khatma = (await service.getKhatma(first.slug, { organizer: first.organizerKey }))!
    expect(khatma).toMatchObject({ ...details, canEdit: true })

    // Anyone with the link can start the next khatma. That must not let them rename the deceased.
    await service.closeKhatma(first.slug, first.organizerKey)
    const second = (await service.startAnother(khatma.memorialSlug))!
    expect(await service.getKhatma(second.slug, { organizer: second.organizerKey })).toMatchObject({ isOrganizer: true, canEdit: false })
    expect(await service.updateDetails(second.slug, second.organizerKey, { ...details, name: 'x' })).toBe(false)
    // Not even once the first one is deleted, and one they start next to it gets no more rights either.
    const mine = (await service.startAnother(khatma.memorialSlug, { organizers: [first.organizerKey] }))!
    expect(await service.deleteKhatma(first.slug, first.organizerKey)).toBe(true)
    expect(await service.updateDetails(second.slug, second.organizerKey, { ...details, name: 'x' })).toBe(false)
    expect(await service.startAnother(khatma.memorialSlug, { organizers: [second.organizerKey] })).toBeNull()
    expect((await service.getMemorial(khatma.memorialSlug))!.name).toBe('محمود حسن')
    // Whoever made the first one is still trusted, through the next one they started.
    expect(await service.updateDetails(mine.slug, mine.organizerKey, details)).toBe(true)
  })

  it('deletes a khatma, and the memorial only with its last one', async () => {
    const first = await create()
    const { memorialSlug } = (await service.getKhatma(first.slug))!
    await service.claimParts(first.slug, [1], 'أحمد', newSecret())
    await service.closeKhatma(first.slug, first.organizerKey)
    const second = (await service.startAnother(memorialSlug))!
    expect(await service.deleteKhatma(first.slug, second.organizerKey)).toBe(false)
    expect(await service.deleteKhatma(first.slug, first.organizerKey)).toBe(true)
    expect(await service.getKhatma(first.slug)).toBeNull()
    expect(await service.getMemorial(memorialSlug)).toMatchObject({ running: [{ slug: second.slug }] })
    expect(await service.deleteKhatma(second.slug, second.organizerKey)).toBe(true)
    expect(await service.getMemorial(memorialSlug)).toBeNull()
  })

  it('moves the claims of one browser to another, in that khatma only', async () => {
    const [here, elsewhere] = [await create(), await create()]
    const [phone, laptop, stranger] = [newSecret(), newSecret(), newSecret()]
    await service.claimParts(here.slug, [1], 'أحمد', phone)
    await service.claimParts(here.slug, [2], 'أحمد', laptop)
    await service.claimParts(here.slug, [3], 'منى', stranger)
    await service.claimParts(elsewhere.slug, [2], 'أحمد', laptop)
    await service.moveClaims(here.slug, laptop, phone)
    const mine = async (slug: string, reader: string) => (await service.getKhatma(slug, { reader }))!.parts.filter((p) => p.mine).map((p) => p.n)
    expect(await mine(here.slug, phone)).toEqual([1, 2])
    expect(await mine(here.slug, laptop)).toEqual([])
    expect(await mine(here.slug, stranger)).toEqual([3])
    expect(await mine(elsewhere.slug, laptop)).toEqual([2])
    expect(await service.finishPart(here.slug, 2, phone)).toBe('finished')
  })

  it('removes a name and keeps what was read', async () => {
    const { slug, organizerKey } = await create()
    const [ahmad, mona] = [newSecret(), newSecret()]
    await service.claimParts(slug, [1, 2], 'أحمد', ahmad)
    await service.claimParts(slug, [3], 'منى', mona)
    await service.finishPart(slug, 1, ahmad)
    expect(await service.removeOwnName(slug, newSecret())).toBe(false)
    expect(await service.removeOwnName(slug, ahmad)).toBe(true)
    expect(await part(slug, 1, ahmad)).toMatchObject({ status: 'done', reader: null, mine: true })
    expect(await part(slug, 3)).toMatchObject({ reader: 'منى' })
    // The part they were still reading is theirs to finish.
    expect(await service.finishPart(slug, 2, ahmad)).toBe('finished')
    expect(await service.removeName(slug, mona, 'منى')).toBe(false)
    expect(await service.removeName(slug, organizerKey, 'منى')).toBe(true)
    const { rows } = await db.query('SELECT count(reader_name)::int AS names FROM parts p JOIN khatmas k ON k.id = p.khatma_id WHERE k.slug = $1', [slug])
    expect(rows[0].names).toBe(0)
  })

  it('lets a reader put their own name back, but not one the organizer removed', async () => {
    const { slug, organizerKey } = await create()
    const [ahmad, mona, boss] = [newSecret(), newSecret(), newSecret()]
    await service.claimParts(slug, [1, 2], 'أحمد', ahmad)
    await service.claimParts(slug, [3], 'منى', mona)
    await service.claimParts(slug, [4], 'سعاد', boss)
    await service.finishPart(slug, 1, ahmad)
    expect(await service.addOwnName(slug, ahmad, 'غيره')).toBe(false)
    await service.removeOwnName(slug, ahmad)
    expect(await part(slug, 1, ahmad)).toMatchObject({ canName: true })
    expect(await part(slug, 1, mona)).toMatchObject({ canName: false })
    expect(await service.addOwnName(slug, newSecret(), 'غريب')).toBe(false)
    expect(await service.addOwnName(slug, ahmad, 'أحمد')).toBe(true)
    expect(await part(slug, 1, ahmad)).toMatchObject({ reader: 'أحمد', canName: false })
    expect(await part(slug, 2)).toMatchObject({ reader: 'أحمد' })
    // Taken off by the organizer: it stays off, until the part is claimed again.
    await service.removeName(slug, organizerKey, 'منى', boss)
    expect(await part(slug, 3, mona)).toMatchObject({ reader: null, canName: false })
    expect(await service.addOwnName(slug, mona, 'منى')).toBe(false)
    await service.releasePart(slug, 3, { reader: mona })
    await service.claimParts(slug, [3], 'علي', ahmad)
    await service.removeOwnName(slug, ahmad)
    expect(await part(slug, 3, ahmad)).toMatchObject({ canName: true })
    // An organizer who reads too, and took their own name off the list.
    await service.removeName(slug, organizerKey, 'سعاد', boss)
    expect(await service.addOwnName(slug, boss, 'سعاد')).toBe(true)
  })

  it('stores no secret in the database', async () => {
    const { slug, organizerKey } = await create()
    const reader = newSecret()
    await service.claimParts(slug, [1], 'أحمد', reader)
    const { rows } = await db.query('SELECT k::text || p::text AS row FROM khatmas k JOIN parts p ON p.khatma_id = k.id WHERE k.slug = $1', [slug])
    for (const { row } of rows) {
      expect(row).not.toContain(reader)
      expect(row).not.toContain(organizerKey)
    }
  })

  describe('accounts and the public page', () => {
    let session: typeof Session
    let accounts: typeof Accounts
    let listing: typeof Listing
    beforeAll(async () => {
      Object.assign(process.env, { APP_URL: 'http://localhost:3000', GOOGLE_CLIENT_ID: 'x', GOOGLE_CLIENT_SECRET: 'x', AUTH_SECRET: 'a'.repeat(44), ADMIN_EMAILS: 'Boss@example.com, other@example.com' })
      session = await import('@/lib/server/session')
      accounts = await import('@/lib/server/account.service')
      listing = await import('@/lib/server/listing.service')
    })
    const use = (next: Browser) => { browser = next }
    const mine = async () => accounts.khatmasFor(await session.myKeys())
    const claim = async (slug: string, parts: number[]) => service.claimParts(slug, parts, 'أحمد', await session.ensureReader(slug, 'أحمد'))
    let people = 0
    const person = () => ({ id: String(++people), email: `p${people}@example.com` })

    it('shows this browser its own khatmas without signing in, and nothing to another', async () => {
      const [made, joined] = [await create(), await create()]
      use(new Map())
      await session.rememberOrganizer(made.slug, made.organizerKey)
      await claim(joined.slug, [4])
      const list = await mine()
      expect(list).toHaveLength(2)
      expect(list.find((k) => k.slug === made.slug)).toMatchObject({ organizer: true, mine: [], reads: false })
      expect(list.find((k) => k.slug === joined.slug)).toMatchObject({ organizer: false, mine: [4], reads: true })
      use(new Map([['kh_reader', newSecret()], ['kh_list', joined.slug], [`kh_org_${made.slug}`, newSecret()]]))
      expect(await mine()).toEqual([])
    })

    it('brings everything to another device, joins parts of both, and leaves nothing after signing out', async () => {
      const google = person()
      const { slug, organizerKey } = await create()
      const [phone, laptop]: Browser[] = [new Map(), new Map()]
      use(phone!)
      await session.rememberOrganizer(slug, organizerKey)
      await claim(slug, [1])
      await session.signIn(google)
      expect([...phone!.keys()].sort()).toEqual(['kh_name', 'kh_session'])
      use(laptop!)
      await claim(slug, [2])
      await session.signIn(google)
      for (const device of [phone!, laptop!]) {
        use(device)
        expect(await mine()).toMatchObject([{ slug, organizer: true, mine: [1, 2] }])
        expect(await session.organizerKey(slug)).toBe(organizerKey)
      }
      expect(await service.finishPart(slug, 2, (await session.readerSecret(slug))!)).toBe('finished')
      await claim(slug, [3])
      const token = laptop!.get('kh_session')!
      await session.signOut()
      expect(laptop!.size).toBe(0)
      expect(await mine()).toEqual([])
      laptop!.set('kh_session', token)
      expect(await session.currentAccount()).toBeNull()
      use(phone!)
      expect((await mine())[0]!.mine).toEqual([1, 3])
    })

    it('never lets a browser bring in keys that do not fit, and keeps accounts apart', async () => {
      const { slug, organizerKey } = await create()
      const owner: Browser = new Map()
      use(owner)
      await session.rememberOrganizer(slug, organizerKey)
      await session.signIn(person())
      use(new Map([[`kh_org_${slug}`, newSecret()], [`kh_read_${slug}`, newSecret()], ['kh_org_bad', newSecret()]]))
      await session.signIn(person())
      expect(await mine()).toEqual([])
      expect(await session.organizerKey(slug)).toBeUndefined()
      const { rows } = await db.query('SELECT encode(organizer_key, \'escape\') AS sealed FROM saved_khatmas s JOIN khatmas k ON k.id = khatma_id WHERE slug = $1', [slug])
      expect(rows).toHaveLength(1)
      expect(rows[0].sealed).not.toContain(organizerKey)
    })

    it('ends old sessions, and gives the keys back when an account is deleted', async () => {
      const { slug, organizerKey } = await create()
      const here: Browser = new Map()
      use(here)
      await session.rememberOrganizer(slug, organizerKey)
      await claim(slug, [7])
      await session.signIn(person())
      const account = (await session.currentAccount())!
      await session.leaveAccount()
      await accounts.deleteAccount(account.id)
      expect(here.has('kh_session')).toBe(false)
      expect(await mine()).toMatchObject([{ slug, organizer: true, mine: [7] }])
      expect((await db.query('SELECT 1 FROM sessions WHERE account_id = $1', [account.id])).rowCount).toBe(0)

      await session.signIn(person())
      await db.query(`UPDATE sessions SET expires_at = now() - interval '1 minute'`)
      expect(await session.currentAccount()).toBeNull()
    })

    it('knows an administrator only by the address Google confirmed', async () => {
      use(new Map())
      expect(await session.isAdmin()).toBe(false)
      await session.signIn({ id: '900', email: 'notboss@example.com' })
      expect(await session.isAdmin()).toBe(false)
      use(new Map())
      await session.signIn({ id: '901', email: 'boss@example.com' })
      expect(await session.isAdmin()).toBe(true)
    })

    it('shows a khatma to everyone only when its creator asked and it was approved', async () => {
      const [quiet, asks, refused] = [await create(), await create({ listed: true }), await create({ listed: true })]
      const shown = async () => (await listing.openKhatmas(1)).khatmas.map((k) => k.slug)
      expect(await shown()).toEqual([])
      const waiting = (await listing.toReview('waiting')).items
      expect(waiting.map((i) => i.slug)).toEqual([asks.slug, refused.slug])
      // A private one can't be published, even by a mistaken request.
      expect(await listing.review([{ slug: quiet.slug, rev: 0 }], 'public')).toBe(0)
      expect(await listing.review([waiting[1]!], 'refused')).toBe(1)
      expect(await listing.review([waiting[0]!], 'public')).toBe(1)
      expect(await shown()).toEqual([asks.slug])
      expect(await listing.askListing(asks.slug, newSecret(), false)).toBe(false)
      expect(await listing.askListing(asks.slug, asks.organizerKey, false)).toBe(true)
      expect(await shown()).toEqual([])
    })

    it('approves many at once, but not one whose text changed after it was read', async () => {
      const made = await Promise.all([create({ listed: true }), create({ listed: true }), create({ listed: true })])
      const seen = (await listing.toReview('waiting')).items
      expect(seen).toHaveLength(3)
      const [changed] = made
      expect(await service.updateDetails(changed!.slug, changed!.organizerKey, { name: 'نص آخر', gender: 'm', dua: '' })).toBe(true)
      expect(await listing.review(seen, 'public')).toBe(2)
      expect((await listing.toReview('waiting')).items).toMatchObject([{ slug: changed!.slug, name: 'نص آخر' }])
      // Already public: a correction takes it off until somebody reads it again.
      await service.updateDetails(made[1]!.slug, made[1]!.organizerKey, { name: 'اسم جديد', gender: 'f', dua: '' })
      expect((await listing.openKhatmas(1)).khatmas.map((k) => k.slug)).toEqual([made[2]!.slug])
      expect((await service.getKhatma(made[1]!.slug))!.listing).toBe('waiting')
    })

    it('never leads strangers from a khatma that was public to the private ones', async () => {
      const shared = await create({ listed: true })
      const { memorialSlug } = (await service.getKhatma(shared.slug))!
      const family = (await service.startAnother(memorialSlug, { organizers: [shared.organizerKey] }))!
      const seen = async (organizer?: string) =>
        service.visibleFrom((await service.getKhatma(shared.slug, { organizer }))!, await service.runningKhatmas(memorialSlug)).map((k) => k.slug)
      expect(await seen()).toContain(family.slug)
      await listing.review((await listing.toReview('waiting')).items.filter((i) => i.slug === shared.slug), 'public')
      expect(await seen()).toEqual([shared.slug])
      expect(await seen(shared.organizerKey)).toContain(family.slug)
      // A correction, or taking it back, does not take the link away from those who have it.
      await service.updateDetails(shared.slug, shared.organizerKey, { name: 'اسم', gender: 'm', dua: '' })
      expect(await seen()).toEqual([])
      await listing.askListing(shared.slug, shared.organizerKey, false)
      expect(await seen()).toEqual([])
    })

    it('lets only the family offer a khatma to strangers', async () => {
      const first = await create()
      await service.closeKhatma(first.slug, first.organizerKey)
      const next = (await service.startAnother((await service.getKhatma(first.slug))!.memorialSlug))!
      expect(await listing.askListing(next.slug, next.organizerKey, true)).toBe(false)
      expect((await service.getKhatma(next.slug))!.listing).toBe('private')
    })
  })
})
