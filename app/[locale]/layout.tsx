import '../globals.css'
import type { Metadata, Viewport } from 'next'
import { Amiri, Amiri_Quran, IBM_Plex_Sans_Arabic, Reem_Kufi } from 'next/font/google'
import { cookies } from 'next/headers'
import { notFound } from 'next/navigation'
import { NextIntlClientProvider } from 'next-intl'
import { getTranslations } from 'next-intl/server'
import type { ReactNode } from 'react'
import { LitGradient } from '@/components/khatma/arch'
import { isLocale } from '@/i18n/routing'
import { appUrl } from '@/lib/server/env'
import { BACKGROUND } from '@/lib/theme'

const plex = IBM_Plex_Sans_Arabic({ subsets: ['arabic', 'latin'], weight: ['400', '500'], variable: '--font-plex' })
const amiri = Amiri({ subsets: ['arabic', 'latin'], weight: '400', variable: '--font-amiri' })
const amiriQuran = Amiri_Quran({ subsets: ['arabic'], weight: '400', variable: '--font-amiri-quran', preload: false })
const reemKufi = Reem_Kufi({ subsets: ['arabic', 'latin'], weight: '400', variable: '--font-reem-kufi' })

type Props = { children: ReactNode; params: Promise<{ locale: string }> }

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('app')
  return {
    metadataBase: new URL(appUrl()),
    title: { default: t('name'), template: `%s | ${t('name')}` },
    description: t('description'),
  }
}

/** The phone's address bar takes the page's own background, in the chosen theme or the device's. */
export async function generateViewport(): Promise<Viewport> {
  const theme = await savedTheme()
  return {
    width: 'device-width',
    initialScale: 1,
    viewportFit: 'cover',
    themeColor: theme ? BACKGROUND[theme] : [
      { media: '(prefers-color-scheme: light)', color: BACKGROUND.light },
      { media: '(prefers-color-scheme: dark)', color: BACKGROUND.dark },
    ],
  }
}

/** Undefined without a choice: the page then follows the device. */
async function savedTheme() {
  const saved = (await cookies()).get('theme')?.value
  return saved === 'light' || saved === 'dark' ? saved : undefined
}

export default async function LocaleLayout({ children, params }: Props) {
  const { locale } = await params
  if (!isLocale(locale)) notFound()
  return (
    <html
      lang={locale}
      dir={locale === 'ar' ? 'rtl' : 'ltr'}
      data-theme={await savedTheme()}
      className={`${plex.variable} ${amiri.variable} ${amiriQuran.variable} ${reemKufi.variable}`}
    >
      <body>
        <LitGradient />
        <NextIntlClientProvider>{children}</NextIntlClientProvider>
      </body>
    </html>
  )
}
