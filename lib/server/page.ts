import 'server-only'
import { notFound } from 'next/navigation'
import { cache } from 'react'
import type { Locale } from '@/i18n/routing'
import { slugSchema } from '@/lib/schemas'
import { appUrl } from './env'
import { boardVersion, firstKhatma, getKhatma, isOrganizerKey, type KhatmaView } from './khatma.service'
import { organizerKey, readerSecret } from './session'

export type SlugParams = { params: Promise<{ locale: Locale; slug: string }> }
export type PartParams = { params: Promise<{ locale: Locale; slug: string; n: string }> }

/** The khatma as this visitor may see it. Loaded once per request, however many callers. */
export const loadKhatma = cache(async (slug: string): Promise<KhatmaView & { version: string }> => {
  if (!slugSchema.safeParse(slug).success) notFound()
  // Read before the khatma: a change in between then costs one extra reload instead of being missed.
  const version = await boardVersion(slug)
  if (!version) notFound()
  const khatma = await getKhatma(slug, { reader: await readerSecret(slug), organizer: await organizerKey(slug) })
  if (!khatma) notFound()
  return { ...khatma, version }
})

/**
 * May offer this khatma to strangers. Anyone with the link can start the next khatma for a person,
 * so that needs the key of the first one: only that person was trusted with the name.
 */
export async function mayList(slug: string): Promise<boolean> {
  const first = await firstKhatma(slug)
  const key = first && (await organizerKey(first))
  return Boolean(key) && isOrganizerKey(first!, key!)
}

export const khatmaUrl = (locale: Locale, slug: string) => `${appUrl()}/${locale}/k/${slug}`
