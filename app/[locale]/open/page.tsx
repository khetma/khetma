import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import { notFound } from 'next/navigation'
import { Column, Hero, Page, TopBar } from '@/components/khatma/chrome'
import { KhatmaRow } from '@/components/khatma/khatma-row'
import { ButtonLink } from '@/components/ui/button'
import type { Locale } from '@/i18n/routing'
import { counted } from '@/lib/format'
import { publicListOn } from '@/lib/server/env'
import { openKhatmas } from '@/lib/server/listing.service'
import { sharedPage } from '@/lib/server/seo'

type Props = { params: Promise<{ locale: Locale }>; searchParams: Promise<{ page?: string }> }

/** People may share this page, but it holds names, so search engines are asked not to list it. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params
  const t = await getTranslations('open')
  return sharedPage({ locale, title: t('title'), description: t('text') })
}

/** Khatmas anyone may join: their creators asked, and whoever runs the site approved. */
export default async function OpenKhatmasPage({ params, searchParams }: Props) {
  if (!publicListOn()) notFound()
  const { locale } = await params
  const asked = Number((await searchParams).page)
  const page = Number.isInteger(asked) ? Math.min(Math.max(asked, 1), 1000) : 1
  const t = await getTranslations('open')
  const names = await getTranslations('part')
  const { khatmas, more } = await openKhatmas(page)
  return (
    <Page>
      <Hero picture="arch" height="300px" wideHeight="440px" opacity={0.7} />
      <TopBar back="/" />
      <Column className="gap-9 px-5 pt-24 pb-14 lg:shell lg:pt-[110px] lg:pb-24">
        <div className="flex flex-col gap-2 text-center lg:text-start">
          <h1 className="font-display text-[42px] leading-[58px] text-balance lg:text-[64px] lg:leading-[90px] ltr:text-[34px] ltr:leading-[46px] lg:ltr:text-[52px]">{t('title')}</h1>
          <p className="max-w-[620px] text-[17px] leading-[29px] text-soft lg:text-xl lg:leading-9">{t('text')}</p>
        </div>
        {khatmas.length ? (
          <ul className="grid gap-x-12 gap-y-9 md:grid-cols-2">
            {khatmas.map((khatma) => (
              <KhatmaRow key={khatma.slug} name={khatma.name} dua={khatma.dua} status={names('available', { kind: khatma.split, ...counted(locale, khatma.counts.open) })} counts={khatma.counts}>
                <ButtonLink variant="outline" href={`/k/${khatma.slug}`} aria-label={t('joinLabel', { name: khatma.name })} className="min-h-11 px-5 text-[15px]">{t('join')}</ButtonLink>
              </KhatmaRow>
            ))}
          </ul>
        ) : (
          <section className="flex flex-col items-center gap-5 py-6 text-center lg:items-start lg:text-start">
            <p className="max-w-[560px] text-[19px] leading-8 text-soft">{t('empty')}</p>
            <ButtonLink href="/new" arrow>{t('start')}</ButtonLink>
          </section>
        )}
        {(page > 1 || more) && (
          <nav className="flex justify-center gap-4">
            {page > 1 && <ButtonLink variant="text" href={`/open?page=${page - 1}`}>{t('newer')}</ButtonLink>}
            {more && <ButtonLink variant="text" href={`/open?page=${page + 1}`}>{t('older')}</ButtonLink>}
          </nav>
        )}
      </Column>
    </Page>
  )
}
