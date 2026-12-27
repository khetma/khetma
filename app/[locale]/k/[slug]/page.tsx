import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import { Hero, Page, WideBar } from '@/components/khatma/chrome'
import { KhatmaBoard } from '@/components/khatma/khatma-board'
import { RunningKhatmas, StartMore } from '@/components/khatma/more-khatmas'
import { PageFooter } from '@/components/khatma/page-footer'
import { StartAnother } from '@/components/khatma/start-another'
import { LanguageSwitch } from '@/components/khatma/switches'
import { BackIcon } from '@/components/ui/icons'
import { Link, redirect } from '@/i18n/navigation'
import { ButtonLink } from '@/components/ui/button'
import { boardParts } from '@/lib/server/board'
import { runningKhatmas, withRoom } from '@/lib/server/khatma.service'
import { loadKhatma, type SlugParams } from '@/lib/server/page'
import { sharedPage } from '@/lib/server/seo'
import { readerName } from '@/lib/server/session'

export async function generateMetadata({ params }: SlugParams): Promise<Metadata> {
  const { locale, slug } = await params
  const khatma = await loadKhatma(slug)
  const title = (await getTranslations('khatma'))('pageTitle', { name: khatma.name })
  return sharedPage({ locale, title, description: khatma.dua || (await getTranslations('app'))('description') })
}

export default async function KhatmaPage({ params }: SlugParams) {
  const { locale, slug } = await params
  const khatma = await loadKhatma(slug)
  if (khatma.status === 'completed') redirect({ href: `/k/${slug}/done`, locale })
  const t = await getTranslations('khatma')
  const app = await getTranslations('app')
  const more = await getTranslations('more')
  const running = await runningKhatmas(khatma.memorialSlug)
  // Strangers find a public khatma. It must not lead them to the family's private ones.
  const others = running.filter((other) => other.slug !== slug && (khatma.listing !== 'public' || khatma.isOrganizer || other.listing === 'public'))
  const active = khatma.status === 'active'
  const mayStart = active && (khatma.isOrganizer || !withRoom(running))
  const next = withRoom(others)
  // Takes the place of the claim button when nothing is left to claim.
  const full = next
    ? <ButtonLink href={`/k/${next}`} arrow className="flex-1">{more('joinOther')}</ButtonLink>
    : mayStart && <StartAnother memorialSlug={khatma.memorialSlug} from={slug} activeSlug={null} label={(await getTranslations('done'))('another', { gender: khatma.gender })} className="flex-1" />
  const fullShown = khatma.counts.open === 0 && !khatma.parts.some((part) => part.mine && part.status === 'claimed')

  const manage = khatma.isOrganizer && (
    <Link href={`/k/${slug}/manage`} className="flex h-11 items-center px-2 text-[15px] text-gold">{t('manage')}</Link>
  )
  return (
    <Page>
      <div className="md:hidden"><Hero picture="arch" height="330px" position="50% 100%" /></div>
      <div className="hidden md:block"><Hero picture="arch" height="600px" /></div>
      <header className="relative flex h-16 items-center justify-between px-3 md:hidden">
        <Link href="/" aria-label={app('back')} className="flex size-11 items-center justify-center"><BackIcon /></Link>
        <div className="flex items-center">
          {manage}
          <LanguageSwitch />
        </div>
      </header>
      <WideBar className="hidden md:flex" end={manage} />
      <KhatmaBoard
        slug={slug}
        version={khatma.version}
        name={khatma.name}
        dua={khatma.dua}
        split={khatma.split}
        holdMinutes={khatma.holdMinutes}
        closed={khatma.status === 'closed'}
        counts={khatma.counts}
        parts={boardParts(khatma, khatma.parts, locale)}
        savedName={await readerName()}
        listed={khatma.listing === 'public'}
        full={full}
      >
        <RunningKhatmas khatmas={others} title={more('others', { gender: khatma.gender })} />
        {mayStart && !(fullShown && !next) && <StartMore slug={slug} memorialSlug={khatma.memorialSlug} gender={khatma.gender} />}
        <PageFooter
          path={`/${locale}/k/${slug}`}
          device={khatma.status === 'active' && khatma.counts.reading > 0 && {
            href: `/k/${slug}/device`,
            holds: khatma.parts.some((part) => part.mine && part.status === 'claimed'),
          }}
          removeNameFrom={khatma.parts.some((part) => part.mine && part.reader) && slug}
          addNameTo={khatma.parts.some((part) => part.canName) && { slug, savedName: await readerName(), listed: khatma.listing === 'public' }}
        />
      </KhatmaBoard>
    </Page>
  )
}
