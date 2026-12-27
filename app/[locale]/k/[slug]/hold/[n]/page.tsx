import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import { ArchCard } from '@/components/khatma/arch'
import { Hero, Page, TopBar } from '@/components/khatma/chrome'
import { HoldActions } from '@/components/khatma/hold-actions'
import { ButtonLink, buttonVariants } from '@/components/ui/button'
import { redirect } from '@/i18n/navigation'
import { digits, duration } from '@/lib/format'
import { partRange } from '@/lib/quran/parts'
import { loadKhatma, type PartParams } from '@/lib/server/page'
import { PRIVATE } from '@/lib/server/seo'

export async function generateMetadata(): Promise<Metadata> {
  return { ...PRIVATE, title: (await getTranslations('hold'))('title') }
}

export default async function HoldPage({ params }: PartParams) {
  const { locale, slug, n } = await params
  const khatma = await loadKhatma(slug)
  const part = khatma.parts[Number(n) - 1]
  if (khatma.status !== 'active' || !part?.mine || part.status !== 'claimed') {
    return redirect({ href: `/k/${slug}`, locale })
  }
  const t = await getTranslations('hold')
  const time = await getTranslations('time')
  const names = await getTranslations('part')
  const reader = await getTranslations('reader')
  const { pages } = partRange(khatma.split, khatma.pagesPerPart, part.n)
  const left = duration(locale, part.minutesLeft ?? 0)
  const current = Math.min(part.pageOffset, pages - 1)
  return (
    <Page>
      <Hero picture="arch" height="430px" wideHeight="100%" opacity={0.8} wideOpacity={0.6} />
      <TopBar back={`/k/${slug}`} wideTitle={(await getTranslations('claim'))('backToKhatma')} />
      <div className="relative pt-5 lg:flex lg:flex-1 lg:flex-col lg:pt-0">
        <ArchCard plainWide className="min-h-[calc(100dvh-84px)] pb-[22px] lg:shell lg:grid lg:min-h-[calc(100dvh-88px)] lg:grid-cols-[minmax(0,1fr)_460px] lg:grid-rows-[1fr_auto] lg:content-end lg:gap-x-20 lg:pb-16">
          <div className="flex flex-col items-center pt-[74px] text-center lg:row-span-2 lg:items-start lg:self-end lg:pt-0 lg:text-start">
            <h1 className="flex flex-col items-center font-display lg:items-start">
              <span className="text-[124px] leading-[128px] text-fill lg:text-[clamp(200px,20vw,300px)] lg:leading-none">{left.n} </span>
              <span className="text-[31px] leading-[46px] lg:text-[52px] lg:leading-[76px] ltr:text-2xl ltr:leading-9 lg:ltr:text-[44px] lg:ltr:leading-[60px]">{time('onHold', left)}</span>
            </h1>
            <p className="mt-2.5 text-base leading-7 text-balance text-muted lg:max-w-[560px] lg:text-xl lg:leading-9">{part.extended ? t('textExtended') : t('text')}</p>
          </div>
          <div className="mt-7 flex flex-col gap-3 lg:mt-0 lg:self-end">
            <div className="flex justify-between text-base leading-6">
              <span>{names('name', { kind: khatma.split, n: digits(locale, part.n) })}</span>
              <span>{reader('pageOf', { page: digits(locale, current + 1), total: digits(locale, pages) })}</span>
            </div>
            <div aria-hidden="true" className="flex h-[3px] gap-[3px]">
              {Array.from({ length: pages }, (_, i) => <div key={i} className={i < current ? 'flex-1 bg-fill' : 'flex-1 bg-track'} />)}
            </div>
          </div>
          <div className="flex flex-col gap-2.5 pt-10 lg:pt-8">
            <ButtonLink href={`/k/${slug}/read/${part.n}`} arrow>{t('continue')}</ButtonLink>
            <a href={`/api/khatma/${slug}/reminder/${part.n}?lang=${locale}`} className={buttonVariants({ variant: 'text' })}>{t('remind')}</a>
            <ButtonLink variant="text" href={`/k/${slug}/device`}>{t('device')}</ButtonLink>
            <HoldActions
              slug={slug}
              n={part.n}
              extendLabel={part.extended ? null : time('extend', duration(locale, khatma.holdMinutes))}
              releaseLabel={t('release', { kind: khatma.split })}
            />
            <span className="text-center text-sm leading-[22px] text-muted">{t('after', { kind: khatma.split })}</span>
          </div>
        </ArchCard>
      </div>
    </Page>
  )
}
