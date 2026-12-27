import type { Metadata } from 'next'
import { useTranslations } from 'next-intl'
import { getTranslations } from 'next-intl/server'
import { DocumentPage, Email, Outside, Section } from '@/components/khatma/document'
import type { Locale } from '@/i18n/routing'
import { contactEmail } from '@/lib/server/env'
import { publicPage } from '@/lib/server/seo'

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale }> }): Promise<Metadata> {
  const { locale } = await params
  const t = await getTranslations('about')
  return publicPage('/about', { locale, title: t('title'), description: t('metaDescription') })
}

export default function AboutPage() {
  const t = useTranslations('about')
  const email = contactEmail()
  return (
    <DocumentPage title={t('title')}>
      <Section id="text" title={t('textTitle')}><p>{t('text')}</p><Outside href="https://tanzil.net">{t('textLink')}</Outside></Section>
      <Section id="audio" title={t('audioTitle')}><p>{t('audio')}</p><Outside href="https://quran.foundation">{t('audioLink')}</Outside></Section>
      <Section id="meaning" title={t('meaningTitle')}><p>{t('meaningText')}</p></Section>
      <Section id="fonts" title={t('fontsTitle')}><p>{t('fonts')}</p></Section>
      <Section id="terms" title={t('termsTitle')}><p>{t('terms')}</p></Section>
      {email && <Section id="contact" title={t('contactTitle')}><p>{t('contact')}</p><Email address={email} /></Section>}
    </DocumentPage>
  )
}
