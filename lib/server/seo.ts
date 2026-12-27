import 'server-only'
import type { Metadata } from 'next'
import type { Locale } from '@/i18n/routing'

/** Pages search engines should list. The sitemap is made from this. */
export const PUBLIC_PATHS = ['', '/new', '/about', '/privacy'] as const

type Text = { locale: Locale; title: string; description: string }

const languages = (path: string) => ({ ar: `/ar${path}`, en: `/en${path}`, 'x-default': `/ar${path}` })

/** What WhatsApp, Facebook, X and others show when a link is sent. */
const preview = ({ locale, title, description }: Text, url?: string): Metadata => {
  const images = [{ url: `/images/share-${locale}.jpg`, width: 1200, height: 630, alt: locale === 'ar' ? 'ختمة' : 'Khetma' }]
  return {
    openGraph: { type: 'website', siteName: locale === 'ar' ? 'ختمة' : 'Khetma', locale: locale === 'ar' ? 'ar_EG' : 'en_US', url, title, description, images },
    twitter: { card: 'summary_large_image', title, description, images },
  }
}

export const publicPage = (path: (typeof PUBLIC_PATHS)[number], text: Text): Metadata => ({
  title: path === '' ? { absolute: text.title } : text.title,
  description: text.description,
  alternates: { canonical: `/${text.locale}${path}`, languages: languages(path) },
  ...preview(text, `/${text.locale}${path}`),
})

export const sitemapEntries = (origin: string) =>
  PUBLIC_PATHS.flatMap((path) =>
    (['ar', 'en'] as const).map((locale) => ({
      url: `${origin}/${locale}${path}`,
      alternates: { languages: Object.fromEntries(Object.entries(languages(path)).map(([lang, href]) => [lang, origin + href])) },
    })),
  )

/** Pages with people's names stay out of search engines. */
export const PRIVATE: Metadata = { robots: { index: false, follow: false, nocache: true } }

/** A private page that people send to each other, so it still gets a good link preview. */
export const sharedPage = (text: Text): Metadata => ({
  ...PRIVATE,
  title: text.title,
  description: text.description,
  ...preview(text),
})
