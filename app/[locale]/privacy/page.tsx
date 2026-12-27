import type { Metadata } from 'next'
import { useLocale, useTranslations } from 'next-intl'
import { getTranslations } from 'next-intl/server'
import { DocumentPage, Email, Outside, Section } from '@/components/khatma/document'
import type { Locale } from '@/i18n/routing'
import { dayAndYear } from '@/lib/format'
import { contactEmail, publicListOn, signInOn } from '@/lib/server/env'
import { publicPage } from '@/lib/server/seo'

/** Change this date whenever the meaning of the text changes. */
const UPDATED = '2026-12-27'

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale }> }): Promise<Metadata> {
  const { locale } = await params
  const t = await getTranslations('privacy')
  return publicPage('/privacy', { locale, title: t('title'), description: t('metaDescription') })
}

export default function PrivacyPage() {
  const t = useTranslations('privacy')
  const email = contactEmail()
  const signIn = signInOn()
  const cookies = ['name', 'keys', 'look', ...(signIn ? (['session', 'attempt'] as const) : [])] as const
  return (
    <DocumentPage
      title={t('title')}
      intro={
        <>
          <p className="max-w-[760px] text-[19px] leading-8 lg:text-[22px] lg:leading-9">{t('summary')}</p>
          <p className="text-[15px] leading-6 text-muted">{t('updated', { date: dayAndYear(useLocale() as Locale, new Date(UPDATED)).join(' ') })}</p>
        </>
      }
    >
      <Section id="stored" title={t('storedTitle')}>
        <p>{t('storedCreator')}</p>
        <p>{t('storedReader')}</p>
        <p>{t('storedAddress')}</p>
      </Section>
      <Section id="seen" title={t('seenTitle')}>
        <p>{t('seenLink')}</p>
        {publicListOn() && <p>{t('seenPublic')}</p>}
        <p>{t('seenSearch')}</p>
        <p>{t('seenOwner')}</p>
      </Section>
      {signIn && (
        <Section id="google" title={t('googleTitle')}>
          <p>{t('googleStored')}</p>
          <p>{t('googleUse')}</p>
          <Outside href="https://policies.google.com/privacy">{t('googleLink')}</Outside>
        </Section>
      )}
      <Section id="cookies" title={t('cookiesTitle')}>
        <p>{t('cookies')}</p>
        <ul className="flex list-disc flex-col gap-2 ps-5 marker:text-gold">
          {cookies.map((cookie) => <li key={cookie}>{t(`cookie.${cookie}`)}</li>)}
        </ul>
      </Section>
      <Section id="others" title={t('othersTitle')}>
        <p>{t('othersHosting')}</p>
        <p>{t('othersAudio')}</p>
        <Outside href="https://quran.foundation">{t('othersAudioLink')}</Outside>
      </Section>
      <Section id="kept" title={t('keptTitle')}>
        <p>{t('kept')}</p>
        <p>{t('keptExpired')}</p>
        <p>{t('keptBackups')}</p>
      </Section>
      <Section id="delete" title={t('deleteTitle')}>
        <ul className="flex list-disc flex-col gap-2 ps-5 marker:text-gold">
          <li>{t('deleteName')}</li>
          <li>{t('deleteKhatma')}</li>
          {signIn && <li>{t('deleteAccount')}</li>}
        </ul>
      </Section>
      <Section id="changes" title={t('changesTitle')}><p>{t('changes')}</p></Section>
      {email && <Section id="contact" title={t('contactTitle')}><p>{t('contact')}</p><Email address={email} /></Section>}
    </DocumentPage>
  )
}
