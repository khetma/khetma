import { defineRouting } from 'next-intl/routing'

export const locales = ['ar', 'en'] as const
export type Locale = (typeof locales)[number]

export const routing = defineRouting({
  locales,
  defaultLocale: 'ar',
  localePrefix: 'always',
  // Arabic first for everyone; English is one tap away.
  localeDetection: false,
  alternateLinks: false,
})

export const isLocale = (value: string | undefined): value is Locale =>
  locales.includes(value as Locale)
