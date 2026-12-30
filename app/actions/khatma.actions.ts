'use server'

import { revalidatePath } from 'next/cache'
import { after } from 'next/server'
import { z } from 'zod'
import { partRange } from '@/lib/quran/parts'
import { partCount } from '@/lib/quran/splits'
import { claimSchema, createSchema, detailsSchema, partSchema, readerNameSchema, slugSchema } from '@/lib/schemas'
import { sendNote } from '@/lib/server/alerts'
import { appUrl, publicListOn } from '@/lib/server/env'
import * as khatmas from '@/lib/server/khatma.service'
import { askListing } from '@/lib/server/listing.service'
import { keyWithinLimit, withinLimit } from '@/lib/server/rate-limit'
import { ensureReader, myKeys, organizerKey, readerSecret, rememberName, rememberOrganizer, rememberReader } from '@/lib/server/session'
import { isSecret } from '@/lib/server/tokens'

/**
 * Every action is a public endpoint: each one validates its input, is rate limited, and proves
 * the caller's right with a secret cookie inside the SQL that makes the change.
 */
type Failure = { ok: false; error: 'invalid' | 'rate_limited' | 'not_allowed' }

const tellAdmin = () => after(() => sendNote(`Khetma: a khatma is waiting for approval at ${appUrl()}/ar/admin`))

export async function createKhatmaAction(form: FormData): Promise<{ ok: true; slug: string } | Failure> {
  const parsed = createSchema.safeParse(form instanceof FormData ? Object.fromEntries(form) : null)
  if (!parsed.success) return { ok: false, error: 'invalid' }
  if (!(await withinLimit('create'))) return { ok: false, error: 'rate_limited' }
  const { slug, organizerKey: key } = await khatmas.createKhatma({ ...parsed.data, listed: parsed.data.listed && publicListOn() })
  if (parsed.data.listed && publicListOn()) tellAdmin()
  await rememberOrganizer(slug, key)
  return { ok: true, slug }
}

export async function startAnotherAction(memorialSlug: string, from?: string): Promise<{ ok: true; slug: string } | Failure> {
  const slug = slugSchema.safeParse(memorialSlug)
  const source = slugSchema.optional().safeParse(from)
  if (!slug.success || !source.success) return { ok: false, error: 'invalid' }
  if (!(await withinLimit('create'))) return { ok: false, error: 'rate_limited' }
  const keys = (await myKeys()).map((key) => key.organizer)
  if (source.data) keys.push(await organizerKey(source.data))
  const created = await khatmas.startAnother(slug.data, { from: source.data, organizers: keys.filter((key) => key !== undefined) })
  if (!created) return { ok: false, error: 'not_allowed' }
  await rememberOrganizer(created.slug, created.organizerKey)
  return { ok: true, slug: created.slug }
}

export async function claimAction(input: {
  slug: string
  parts: number[]
  name: string
}): Promise<khatmas.ClaimResult | Failure> {
  const parsed = claimSchema.safeParse(input)
  if (!parsed.success) return { ok: false, error: 'invalid' }
  if (!(await withinLimit('claim'))) return { ok: false, error: 'rate_limited' }
  const { slug, parts, name } = parsed.data
  return khatmas.claimParts(slug, parts, name, await ensureReader(slug, name))
}

const target = z.object({ slug: slugSchema, n: partSchema })

/** Null when the caller has no key that is good for this khatma. */
async function authorize(slug: string, n: number, as: 'reader' | 'organizer') {
  const parsed = target.safeParse({ slug, n })
  if (!parsed.success) return null
  const secret = as === 'reader' ? await readerSecret(parsed.data.slug) : await organizerKey(parsed.data.slug)
  if (!secret || !(await (as === 'reader' ? khatmas.isReaderKey : khatmas.isOrganizerKey)(parsed.data.slug, secret))) return null
  return { ...parsed.data, secret }
}

async function authorizeChange(slug: string, n: number, as: 'reader' | 'organizer') {
  const auth = await authorize(slug, n, as)
  return auth && (await keyWithinLimit('update', auth.secret)) ? auth : null
}

export async function finishAction(slug: string, n: number) {
  const auth = await authorize(slug, n, 'reader')
  if (!auth) return null
  if (!(await keyWithinLimit('update', auth.secret))) return 'rate_limited'
  return khatmas.finishPart(auth.slug, auth.n, auth.secret)
}

export async function savePageAction(slug: string, n: number, offset: number): Promise<boolean> {
  const auth = await authorize(slug, n, 'reader')
  if (!auth || !(await keyWithinLimit('savePage', auth.secret))) return false
  const khatma = await khatmas.getSplit(auth.slug)
  if (!khatma || auth.n > partCount(khatma.split, khatma.pagesPerPart)) return false
  const { pages } = partRange(khatma.split, khatma.pagesPerPart, auth.n)
  if (!Number.isInteger(offset) || offset < 0 || offset >= pages) return false
  return khatmas.savePage(auth.slug, auth.n, auth.secret, offset)
}

export async function changeClaimAction(
  slug: string,
  n: number,
  change: 'extend' | 'release',
  as: 'reader' | 'organizer',
): Promise<boolean> {
  if (as !== 'reader' && as !== 'organizer') return false
  const auth = await authorizeChange(slug, n, as)
  if (!auth) return false
  const actor = as === 'reader' ? { reader: auth.secret } : { organizer: auth.secret }
  const changed =
    change === 'extend'
      ? await khatmas.extendPart(auth.slug, auth.n, actor)
      : change === 'release'
        ? await khatmas.releasePart(auth.slug, auth.n, actor)
        : false
  revalidatePath('/[locale]/k/[slug]', 'layout')
  return changed
}

export async function closeAction(slug: string): Promise<boolean> {
  const auth = await authorizeChange(slug, 1, 'organizer')
  if (!auth) return false
  const closed = await khatmas.closeKhatma(auth.slug, auth.secret)
  revalidatePath('/[locale]/k/[slug]', 'layout')
  return closed
}

export async function updateDetailsAction(slug: string, details: { name: string; gender: 'm' | 'f'; dua: string }): Promise<boolean> {
  const parsed = detailsSchema.safeParse(details)
  if (!parsed.success) return false
  const auth = await authorizeChange(slug, 1, 'organizer')
  if (!auth) return false
  const saved = await khatmas.updateDetails(auth.slug, auth.secret, parsed.data)
  revalidatePath('/[locale]/k/[slug]', 'layout')
  return saved
}

/** Asks for a place on the public page, or gives it up. */
export async function listingAction(slug: string, wanted: boolean): Promise<boolean> {
  const auth = await authorizeChange(slug, 1, 'organizer')
  if (!auth || typeof wanted !== 'boolean' || (wanted && !publicListOn())) return false
  const saved = await askListing(auth.slug, auth.secret, wanted)
  if (saved && wanted) tellAdmin()
  revalidatePath('/[locale]/k/[slug]', 'layout')
  return saved
}

/** Nothing is revalidated: the page this is called from no longer exists, and the caller leaves it. */
export async function deleteKhatmaAction(slug: string): Promise<boolean> {
  const auth = await authorizeChange(slug, 1, 'organizer')
  return auth ? khatmas.deleteKhatma(auth.slug, auth.secret) : false
}

/** Without a name: the reader's own. With one: the organizer removes it from the whole khatma. */
export async function removeNameAction(slug: string, name?: string): Promise<boolean> {
  const parsed = readerNameSchema.optional().safeParse(name)
  if (!parsed.success) return false
  const auth = await authorizeChange(slug, 1, parsed.data === undefined ? 'reader' : 'organizer')
  if (!auth) return false
  const removed = await (parsed.data === undefined
    ? khatmas.removeOwnName(auth.slug, auth.secret)
    : khatmas.removeName(auth.slug, auth.secret, parsed.data, await readerSecret(auth.slug)))
  revalidatePath('/[locale]/k/[slug]', 'layout')
  return removed
}

/** Puts a reader's name back on the parts they took it off. */
export async function addNameAction(slug: string, name: string): Promise<boolean> {
  const parsed = readerNameSchema.safeParse(name)
  const auth = parsed.success && (await authorizeChange(slug, 1, 'reader'))
  if (!auth) return false
  const added = await khatmas.addOwnName(auth.slug, auth.secret, parsed.data)
  if (added) await rememberName(parsed.data)
  revalidatePath('/[locale]/k/[slug]', 'layout')
  return added
}

/** Trades the key in a private organizer link for the cookie. */
export async function unlockAction(slug: string, key: string): Promise<boolean> {
  const parsed = slugSchema.safeParse(slug)
  if (!parsed.success || !isSecret(key) || !(await withinLimit('unlock'))) return false
  if (!(await khatmas.isOrganizerKey(parsed.data, key))) return false
  await rememberOrganizer(parsed.data, key)
  return true
}

async function broughtKey(slug: string, key: string) {
  const parsed = slugSchema.safeParse(slug)
  if (!parsed.success || !isSecret(key) || !(await withinLimit('unlock'))) return null
  const mine = (await khatmas.getKhatma(parsed.data, { reader: key }))?.parts.filter((part) => part.mine) ?? []
  if (!mine.length) return null
  return {
    slug: parsed.data,
    name: mine.find((part) => part.reader)?.reader ?? null,
    parts: mine.filter((part) => part.status === 'claimed').map((part) => part.n),
  }
}

/** Whose claims a link from another browser holds, to ask before taking them over. */
export async function peekReaderAction(slug: string, key: string): Promise<{ name: string | null; parts: number[] } | null> {
  const found = await broughtKey(slug, key)
  return found && { name: found.name, parts: found.parts }
}

/** Trades the key in a reader's own link for a cookie. What this browser already claimed here comes along. */
export async function resumeAction(slug: string, key: string): Promise<boolean> {
  const found = await broughtKey(slug, key)
  if (!found) return false
  const before = await readerSecret(found.slug)
  if (before && before !== key) await khatmas.moveClaims(found.slug, before, key)
  await rememberReader(found.slug, key, found.name)
  revalidatePath('/[locale]/k/[slug]', 'layout')
  return true
}
