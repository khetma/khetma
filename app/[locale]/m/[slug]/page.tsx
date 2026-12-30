import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import { cache } from 'react'
import { LitArch } from '@/components/khatma/arch'
import { Column, Hero, Page, TopBar } from '@/components/khatma/chrome'
import { RunningKhatmas } from '@/components/khatma/more-khatmas'
import { PageFooter } from '@/components/khatma/page-footer'
import { ShareButton } from '@/components/khatma/share-button'
import { StartAnother } from '@/components/khatma/start-another'
import { UserText } from '@/components/ui/user-text'
import { Link } from '@/i18n/navigation'
import { counted, dayAndYear, digits } from '@/lib/format'
import { slugSchema } from '@/lib/schemas'
import { appUrl } from '@/lib/server/env'
import { getMemorial, withRoom } from '@/lib/server/khatma.service'
import type { SlugParams } from '@/lib/server/page'
import { sharedPage } from '@/lib/server/seo'
import { cn } from '@/lib/utils'

type Props = SlugParams & { searchParams: Promise<{ p?: string }> }

const load = cache(async (slug: string, page: number) => {
  const memorial = slugSchema.safeParse(slug).success ? await getMemorial(slug, page) : null
  if (!memorial) notFound()
  return memorial
})

const pageNumber = async (searchParams: Props['searchParams']) => {
  const page = Number((await searchParams).p)
  return Number.isInteger(page) && page > 0 ? page : 1
}

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { locale, slug } = await params
  const { name, dua } = await load(slug, await pageNumber(searchParams))
  return sharedPage({ locale, title: name, description: dua || (await getTranslations('app'))('description') })
}

export default async function MemorialPage({ params, searchParams }: Props) {
  const { locale, slug } = await params
  const memorial = await load(slug, await pageNumber(searchParams))
  const t = await getTranslations('memorial')
  const { gender, completed, first, name, page, pages, running, total } = memorial
  const last = running[0]?.slug ?? completed.at(-1)?.slug
  const actions = (
    <>
      <StartAnother className="flex-1" memorialSlug={slug} activeSlug={withRoom(running)} label={t('start')} />
      <ShareButton url={`${appUrl()}/${locale}/m/${slug}`} title={name} />
    </>
  )
  return (
    <Page>
      <Hero picture="dawn" height="480px" wideHeight="680px" opacity={0.55} />
      <TopBar back={last ? `/k/${last}` : '/'} wideTitle={(await getTranslations('claim'))('backToKhatma')} />
      <Column className="gap-[30px] px-5 pt-2.5 pb-7 lg:shell lg:gap-14 lg:pt-[110px] lg:pb-20">
        <div className="flex flex-col items-center gap-2 text-center lg:flex-row lg:flex-wrap lg:items-end lg:gap-x-12 lg:gap-y-8 lg:text-start">
          <div className="flex min-w-0 flex-col items-center gap-2 lg:grow lg:basis-[420px] lg:items-start">
          <h1 className={cn('font-display text-balance', 'lg:text-[clamp(44px,5vw,76px)] lg:leading-[1.4]', 'pt-[200px] lg:pt-[180px]', name.length > 26 ? 'text-[30px] leading-[44px]' : 'text-[42px] leading-[59px] ltr:text-[32px] ltr:leading-[46px]')}><UserText>{name}</UserText></h1>
          <p className="font-display text-[22px] leading-9 text-balance text-soft lg:text-[29px] lg:leading-[48px] ltr:text-lg ltr:leading-7 lg:ltr:text-2xl lg:ltr:leading-9"><UserText>{memorial.dua}</UserText></p>
          </div>
          <div className="hidden w-[460px] shrink-0 gap-3 lg:flex">{actions}</div>
        </div>
        {/* With only one, the button above opens it. */}
        {(running.length > 1 || (running[0] && !running[0].open)) && <RunningKhatmas khatmas={running} title={(await getTranslations('more'))('running', { gender })} />}
        <div className="flex flex-col gap-[18px]">
          <h2 className="text-center text-[17px] leading-[26px] text-gold lg:text-start lg:text-xl">{t('count', { gender, ...counted(locale, total) })}</h2>
          <div className="grid grid-cols-3 gap-2.5 lg:grid-cols-[repeat(auto-fill,minmax(190px,1fr))] lg:gap-6">
            {completed.map((khatma, i) => {
              const [day, year] = dayAndYear(locale, khatma.endedAt)
              return (
                <Link
                  key={khatma.slug}
                  href={`/k/${khatma.slug}/done`}
                  className="relative flex h-[190px] flex-col items-center justify-between px-1 pt-[58px] pb-3.5 lg:h-[300px] lg:pt-24 lg:pb-7 text-center text-on-lit"
                >
                  <LitArch stretch className="absolute inset-0 size-full" />
                  <span className="relative font-display text-[28px] leading-[38px] lg:text-[42px] lg:leading-[58px] ltr:text-2xl lg:ltr:text-4xl">{t('ordinal', { i: String(first + i), n: digits(locale, first + i) })}</span>
                  <span className="relative text-sm leading-[21px] text-on-lit-soft lg:text-lg lg:leading-7">
                    {day}<br />{year}<br />{t('readers', counted(locale, khatma.readers))}
                  </span>
                </Link>
              )
            })}
          </div>
          {pages > 1 && (
            <nav className="flex min-h-11 items-center justify-between text-base text-gold">
              {page < pages ? <Link href={`/m/${slug}?p=${page + 1}`} className="py-2.5">{t('older')}</Link> : <span />}
              {page > 1 && <Link href={`/m/${slug}?p=${page - 1}`} className="py-2.5">{t('newer')}</Link>}
            </nav>
          )}
        </div>
        <div className="mt-auto flex gap-2.5 lg:hidden">{actions}</div>
        <PageFooter path={`/${locale}/m/${slug}`} />
      </Column>
    </Page>
  )
}
