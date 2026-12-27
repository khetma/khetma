import type { Metadata } from 'next'
import { useTranslations } from 'next-intl'
import { getTranslations } from 'next-intl/server'
import type { ReactNode } from 'react'
import { Column, Hero, Page, TopBar } from '@/components/khatma/chrome'
import type { Locale } from '@/i18n/routing'
import { contactEmail, signInOn } from '@/lib/server/env'
import { publicPage } from '@/lib/server/seo'

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale }> }): Promise<Metadata> {
  const { locale } = await params
  const t = await getTranslations('about')
  return publicPage('/about', { locale, title: t('title'), description: t('metaDescription') })
}

const Section = ({ id, title, children }: { id: string; title: string; children: ReactNode }) => (
  <section id={id} className="flex flex-col gap-2 border-t border-dotted border-line pt-5 text-base leading-7 text-soft lg:grid lg:grid-cols-[300px_minmax(0,1fr)] lg:gap-10 lg:pt-8 lg:text-lg lg:leading-8">
    <h2 className="font-display text-[27px] leading-10 text-fg lg:text-[32px]">{title}</h2>
    <div className="flex flex-col gap-2 lg:gap-4">{children}</div>
  </section>
)

const Outside = ({ href, children }: { href: string; children: ReactNode }) => (
  <a href={href} target="_blank" rel="noopener noreferrer" className="tap self-start text-gold underline decoration-dotted underline-offset-4">{children}</a>
)

export default function AboutPage() {
  const t = useTranslations('about')
  const email = contactEmail()
  return (
    <Page>
      <Hero picture="arch" height="300px" opacity={0.7} />
      <TopBar back="/" />
      <Column className="gap-6 px-6 pt-24 pb-12 lg:mx-auto lg:w-full lg:max-w-[1080px] lg:gap-10 lg:pt-[120px] lg:pb-24">
        <h1 className="text-center font-display text-[38px] leading-[53px] lg:pb-6 lg:text-start lg:text-[72px] lg:leading-[100px]">{t('title')}</h1>
        <Section id="text" title={t('textTitle')}><p>{t('text')}</p><Outside href="https://tanzil.net">{t('textLink')}</Outside></Section>
        <Section id="audio" title={t('audioTitle')}><p>{t('audio')}</p><Outside href="https://quran.foundation">{t('audioLink')}</Outside></Section>
        <Section id="fonts" title={t('fontsTitle')}><p>{t('fonts')}</p></Section>
        <Section id="privacy" title={t('privacyTitle')}>
          <p>{t('privacy1')}</p><p>{t('privacy2')}</p><p>{t('privacy3')}</p><p>{t('privacy4')}</p><p>{t('privacy5')}</p><p>{t('privacy6')}</p>{signInOn() && <p>{t('privacy7')}</p>}
        </Section>
        <Section id="terms" title={t('termsTitle')}><p>{t('terms')}</p></Section>
        {email && (
          <Section id="contact" title={t('contactTitle')}><p>{t('contact')}</p><a href={`mailto:${email}`} className="tap self-start text-gold underline decoration-dotted underline-offset-4"><bdi>{email}</bdi></a></Section>
        )}
      </Column>
    </Page>
  )
}
