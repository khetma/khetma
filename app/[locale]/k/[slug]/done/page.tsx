import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import { LitArch } from '@/components/khatma/arch'
import { Column, Hero, Page, WideBar } from '@/components/khatma/chrome'
import { PageFooter } from '@/components/khatma/page-footer'
import { StartAnother } from '@/components/khatma/start-another'
import { ButtonLink } from '@/components/ui/button'
import { redirect } from '@/i18n/navigation'
import { runningKhatmas, visibleFrom, withRoom } from '@/lib/server/khatma.service'
import { loadKhatma, type SlugParams } from '@/lib/server/page'
import { sharedPage } from '@/lib/server/seo'
import { readerName } from '@/lib/server/session'

export async function generateMetadata({ params }: SlugParams): Promise<Metadata> {
  const { locale, slug } = await params
  const { name } = await loadKhatma(slug)
  const t = await getTranslations('done')
  return sharedPage({ locale, title: t('title'), description: t('for', { name }) })
}

export default async function DonePage({ params }: SlugParams) {
  const { locale, slug } = await params
  const khatma = await loadKhatma(slug)
  if (khatma.status !== 'completed') return redirect({ href: `/k/${slug}`, locale })
  const t = await getTranslations('done')
  const activeSlug = withRoom(visibleFrom(khatma, await runningKhatmas(khatma.memorialSlug)))
  const readers = [...new Set(khatma.parts.flatMap((part) => part.reader ?? []))].sort((a, b) => a.localeCompare(b, locale))
  return (
    <Page>
      <Hero picture="dawn" height="480px" wideHeight="680px" />
      <WideBar />
      <Column className="gap-8 px-[26px] pt-[372px] pb-[30px] lg:shell lg:gap-14 lg:pt-[330px] lg:pb-20">
        <div className="flex flex-col items-center gap-1 text-center">
          <h1 className="font-display text-[64px] leading-[90px] lg:text-[clamp(96px,9vw,136px)] lg:leading-[1.4] ltr:text-[52px] ltr:leading-[70px] lg:ltr:text-[96px] lg:ltr:leading-[1.3]">{t('title')}</h1>
          <p className="font-display text-[25px] leading-10 text-gold lg:text-[36px] lg:leading-[56px]">{t('for', { name: khatma.name })}</p>
        </div>
        {/* One light for every part, up to 60; more would be a wall of dots. */}
        <div aria-hidden="true" className="grid grid-cols-[repeat(15,17px)] justify-center gap-x-[5px] gap-y-[7px] lg:grid-cols-[repeat(30,24px)] lg:gap-x-2 lg:gap-y-3">
          {Array.from({ length: Math.min(khatma.counts.total, 60) }, (_, i) => <LitArch key={i} className="h-[29px] w-[17px] lg:h-[41px] lg:w-6" />)}
        </div>
        <div className="contents lg:grid lg:grid-cols-2 lg:gap-20 lg:border-t lg:border-dotted lg:border-gold lg:pt-12">
        <div className="flex flex-col gap-2.5 text-center lg:text-start">
          <h2 className="text-base text-gold">{t('duaTitle')}</h2>
          <p lang="ar" dir="rtl" className="font-display text-[25px] leading-[48px] text-pretty lg:text-[29px] lg:leading-[58px] ltr:lg:text-right">{t('dua')}</p>
        </div>
        <div className="flex flex-col gap-2.5 border-t border-dotted border-gold pt-[26px] text-center lg:border-0 lg:pt-0 lg:text-start">
          <h2 className="text-base text-gold">{t('thanks')}</h2>
          {readers.length > 0 && <p className="font-display text-[23px] leading-[42px] text-balance lg:text-[29px] lg:leading-[58px]">{readers.join(t('listSeparator'))}</p>}
        </div>
        </div>
        <div className="mt-auto flex flex-col gap-2.5 lg:mx-auto lg:mt-0 lg:grid lg:w-[640px] lg:grid-cols-2 lg:gap-3">
          {khatma.guarded ? (
            // The person's page lists the family's private khatmas too.
            <ButtonLink href={activeSlug ? `/k/${activeSlug}` : '/new'} arrow className="lg:col-span-2">{activeSlug ? t('openActive') : t('startOwn')}</ButtonLink>
          ) : (
            <>
              <StartAnother memorialSlug={khatma.memorialSlug} from={slug} activeSlug={activeSlug} label={t('another', { gender: khatma.gender })} />
              <ButtonLink variant="outline" href={`/m/${khatma.memorialSlug}`}>{t('memorial')}</ButtonLink>
            </>
          )}
        </div>
        <PageFooter
          path={`/${locale}/k/${slug}/done`}
          manage={khatma.isOrganizer && `/k/${slug}/manage`}
          removeNameFrom={khatma.parts.some((part) => part.named) && slug}
          addNameTo={khatma.parts.some((part) => part.canName) && { slug, savedName: await readerName(), listed: khatma.listing === 'public' }}
        />
      </Column>
    </Page>
  )
}
