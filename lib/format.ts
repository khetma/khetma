import type { Locale } from '@/i18n/routing'

/** Digits as the page writes them: ٢٩ in Arabic, 29 in English. */
export const digits = (locale: Locale, value: number): string =>
  locale === 'ar' ? String(value).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)]!) : String(value)

/** Message arguments for a counted noun: `count` picks the plural form, `n` is what is written. */
export const counted = (locale: Locale, value: number) => ({ count: value, n: digits(locale, value) })

/** Minutes as the unit people would say: minutes, then hours up to three days, then days. */
export function duration(locale: Locale, minutes: number) {
  if (minutes < 60) return { unit: 'minutes', ...counted(locale, Math.max(1, minutes)) }
  if (minutes <= 72 * 60) return { unit: 'hours', ...counted(locale, Math.ceil(minutes / 60)) }
  return { unit: 'days', ...counted(locale, Math.ceil(minutes / 1440)) }
}

const DATE_LOCALE = { ar: 'ar-EG-u-nu-arab', en: 'en-GB' } as const

// Building a formatter is slow and using one is fast, so each is made once.
const formatters = (options: Intl.DateTimeFormatOptions) => ({
  ar: new Intl.DateTimeFormat(DATE_LOCALE.ar, options),
  en: new Intl.DateTimeFormat(DATE_LOCALE.en, options),
})
const LONG_DATE = formatters({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
const DAY = formatters({ day: 'numeric', month: 'long', timeZone: 'Africa/Cairo' })
const YEAR = formatters({ year: 'numeric', timeZone: 'Africa/Cairo' })

/** `date` is a plain calendar day such as 2027-01-15, so it is read and written in UTC. */
export const longDate = (locale: Locale, date: string): string =>
  LONG_DATE[locale].format(new Date(`${date}T00:00:00Z`)).replace(/[،,]/g, '')

export const dayAndYear = (locale: Locale, date: Date): [string, string] =>
  [DAY[locale].format(date), YEAR[locale].format(date)]
