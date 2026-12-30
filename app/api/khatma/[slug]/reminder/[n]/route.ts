import { getTranslations } from 'next-intl/server'
import { routing, isLocale } from '@/i18n/routing'
import { calendarFile, remindAt } from '@/lib/calendar'
import { digits } from '@/lib/format'
import { partSchema, slugSchema } from '@/lib/schemas'
import { appUrl } from '@/lib/server/env'
import { getKhatma, isReaderKey } from '@/lib/server/khatma.service'
import { keyWithinLimit } from '@/lib/server/rate-limit'
import { readerSecret } from '@/lib/server/session'

/** A calendar event that reminds a reader before their own claim runs out. */
export async function GET(request: Request, { params }: { params: Promise<{ slug: string; n: string }> }) {
  const asked = await params
  const slug = slugSchema.safeParse(asked.slug)
  const n = partSchema.safeParse(asked.n)
  const lang = new URL(request.url).searchParams.get('lang') ?? ''
  const locale = isLocale(lang) ? lang : routing.defaultLocale
  if (!slug.success || !n.success) return new Response(null, { status: 404 })
  const reader = await readerSecret(slug.data)
  if (!reader || !(await isReaderKey(slug.data, reader))) return new Response(null, { status: 404 })
  if (!(await keyWithinLimit('update', reader))) return new Response(null, { status: 429 })
  const khatma = await getKhatma(slug.data, { reader })
  const part = khatma?.parts[n.data - 1]
  if (khatma?.status !== 'active' || !part?.mine || part.minutesLeft === null) return new Response(null, { status: 404 })
  const t = await getTranslations({ locale, namespace: 'hold' })
  const names = await getTranslations({ locale, namespace: 'part' })
  const url = `${appUrl()}/${locale}/k/${khatma.slug}`
  const now = new Date()
  const file = calendarFile({
    uid: `${khatma.slug}-${part.n}@${new URL(appUrl()).hostname}`,
    at: remindAt(now, part.minutesLeft),
    now,
    title: t('remindTitle', { part: names('name', { kind: khatma.split, n: digits(locale, part.n) }), name: khatma.name }),
    text: `${t('remindText')}\n${url}`,
    url,
  })
  return new Response(file, {
    headers: { 'Content-Type': 'text/calendar; charset=utf-8', 'Content-Disposition': 'inline; filename="khatma.ics"', 'Cache-Control': 'no-store' },
  })
}
