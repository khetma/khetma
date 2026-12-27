import 'server-only'
import { notFound } from 'next/navigation'
import { cache } from 'react'
import type { Locale } from '@/i18n/routing'
import { slugSchema } from '@/lib/schemas'
import { appUrl } from './env'
import { boardVersion, getKhatma, type KhatmaView } from './khatma.service'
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

export const khatmaUrl = (locale: Locale, slug: string) => `${appUrl()}/${locale}/k/${slug}`
