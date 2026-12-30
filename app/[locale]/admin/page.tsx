import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import { notFound } from 'next/navigation'
import { Column, Page, TopBar } from '@/components/khatma/chrome'
import { Moderation } from '@/components/khatma/moderation'
import { ReviewList } from '@/components/khatma/review-list'
import type { Locale } from '@/i18n/routing'
import { counted } from '@/lib/format'
import { toReview } from '@/lib/server/listing.service'
import { PRIVATE } from '@/lib/server/seo'
import { isAdmin } from '@/lib/server/session'

export const metadata: Metadata = PRIVATE

/** Where whoever runs the site answers requests for the public page. For anyone else it doesn't exist. */
export default async function AdminPage({ params }: { params: Promise<{ locale: Locale }> }) {
  if (!(await isAdmin())) notFound()
  const { locale } = await params
  const t = await getTranslations('admin')
  const [waiting, shown] = await Promise.all([toReview('waiting'), toReview('public')])
  const heading = 'font-display text-[30px] leading-[44px]'
  return (
    <Page>
      <TopBar back="/me" title={t('title')} />
      <Column className="gap-12 px-5 pt-6 pb-16 lg:shell">
        <h1 className="font-display text-[38px] leading-[54px] lg:text-[52px] lg:leading-[74px]">{t('title')}</h1>
        <section className="flex flex-col gap-2">
          <h2 className={heading}>{t('waiting')}</h2>
          <p className="max-w-[680px] text-base leading-7 text-muted">{t('count', counted(locale, waiting.total))} {t('waitingText')}</p>
          <ReviewList key={waiting.items.map((item) => item.slug + item.rev).join()} items={waiting.items} waiting />
        </section>
        <section className="flex flex-col gap-2">
          <h2 className={heading}>{t('public')}</h2>
          <p className="max-w-[680px] text-base leading-7 text-muted">{t('count', counted(locale, shown.total))} {t('publicText')}</p>
          <ReviewList key={shown.items.map((item) => item.slug + item.rev).join()} items={shown.items} />
        </section>
        <section className="flex flex-col gap-2">
          <h2 className={heading}>{t('removeTitle')}</h2>
          <p className="max-w-[680px] pb-2 text-base leading-7 text-muted">{t('removeText')}</p>
          <Moderation />
        </section>
      </Column>
    </Page>
  )
}
