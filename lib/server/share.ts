import 'server-only'
import { getTranslations } from 'next-intl/server'
import type { Locale } from '@/i18n/routing'
import { duration, longDate } from '@/lib/format'
import type { KhatmaView } from './khatma.service'
import { khatmaUrl } from './page'

/** The invitation, line by line. Used on screen and as the WhatsApp message. */
export async function shareMessage(locale: Locale, khatma: KhatmaView) {
  const t = await getTranslations('share')
  const time = await getTranslations('time')
  const url = khatmaUrl(locale, khatma.slug)
  const before = [
    t('greeting'),
    t('invite', { name: khatma.name, gender: khatma.gender }),
    t('how', { kind: khatma.split, time: time('within', duration(locale, khatma.holdMinutes)) }),
    ...(khatma.targetDate && Date.parse(khatma.targetDate) > Date.now() - 86_400_000 ? [t('by', { date: longDate(locale, khatma.targetDate) })] : []),
  ]
  const after = t('thanks')
  return { url, before, after, whatsapp: `https://wa.me/?text=${encodeURIComponent([...before, url, after].join('\n'))}` }
}
