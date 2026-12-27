import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import { ArchCard } from '@/components/khatma/arch'
import { Hero, Page, TopBar } from '@/components/khatma/chrome'
import { OwnPart } from '@/components/khatma/own-part'
import { QrCode } from '@/components/khatma/qr-code'
import { SignInButton } from '@/components/khatma/sign-in'
import { buttonVariants, ButtonLink } from '@/components/ui/button'
import { CopyButton } from '@/components/ui/copy-button'
import { ArrowIcon } from '@/components/ui/icons'
import { boardParts } from '@/lib/server/board'
import { signInOn } from '@/lib/server/env'
import { khatmaUrl, loadKhatma, type SlugParams } from '@/lib/server/page'
import { PRIVATE } from '@/lib/server/seo'
import { currentAccount, organizerKey, readerName } from '@/lib/server/session'
import { shareMessage } from '@/lib/server/share'

export async function generateMetadata(): Promise<Metadata> {
  return { ...PRIVATE, title: (await getTranslations('share'))('title') }
}

/** Parts offered here. A khatma split by page has 604, and its own page shows them all. */
const OFFERED = 30

export default async function SharePage({ params }: SlugParams) {
  const { locale, slug } = await params
  const khatma = await loadKhatma(slug)
  const t = await getTranslations('share')
  const { url, before, after, whatsapp } = await shareMessage(locale, khatma)
  const shown = url.replace(/^https?:\/\//, '')
  const wideTitle = (await getTranslations('claim'))('backToKhatma')
  const account = await currentAccount()
  const manage = await getTranslations('manage')
  const board = await getTranslations('khatma')
  const own = khatma.parts.find((part) => part.mine && part.status === 'claimed')
  const open = khatma.status === 'active' ? khatma.parts.filter((part) => part.status === 'open') : []
  const qr = (
    <>
      <QrCode value={url} label={t('qr')} />
      <p className="text-center text-[15px] leading-[25px] text-muted">{t('print')}</p>
    </>
  )
  return (
    <Page>
      <Hero picture="arch" height="430px" wideHeight="100%" opacity={0.75} wideOpacity={0.35} />
      <TopBar back={`/k/${slug}`} wideTitle={wideTitle} />
      <div className="relative flex-1 pt-[26px] lg:shell lg:flex lg:items-center lg:justify-between lg:gap-20 lg:pt-4 lg:pb-16">
        <ArchCard plainWide className="pb-3.5 lg:max-w-[640px] lg:pb-0">
          <div className="flex flex-col items-center pt-[104px] text-center lg:items-start lg:pt-0 lg:text-start">
            <h1 className="font-display text-[44px] leading-[62px] lg:text-[72px] lg:leading-[100px] ltr:text-[36px] lg:ltr:text-[60px]">{t('title')}</h1>
            <p className="text-base leading-[26px] text-muted lg:text-xl lg:leading-8">{t('subtitle')}</p>
          </div>
          <div className="mt-[34px] flex flex-col gap-1 border-y border-dotted border-gold py-[18px] text-[17px] leading-[29px] lg:mt-8 lg:py-6 lg:text-xl lg:leading-9">
            {before.map((line) => <span key={line}>{line}</span>)}
            <span dir="ltr" className="truncate text-gold rtl:text-right">{shown}</span>
            <span>{after}</span>
          </div>
          <div className="contents lg:mt-8 lg:flex lg:items-center lg:gap-3">
            <a href={whatsapp} target="_blank" rel="noopener noreferrer" className={buttonVariants({ className: 'mt-6 lg:mt-0 lg:flex-1' })}>
              {t('whatsapp')}
              <ArrowIcon />
            </a>
            <div className="mt-[18px] flex items-center justify-between gap-3 lg:mt-0 lg:px-4">
              <span dir="ltr" className="min-w-0 truncate text-base lg:hidden">{shown}</span>
              <CopyButton value={url} label={t('copy')} copied={t('copied')} />
            </div>
          </div>
          {khatma.status === 'active' && (own || open.length > 0) && (
            <section className="mt-6 flex flex-col gap-2 border-t border-dotted border-gold pt-5 lg:mt-7">
              <h2 className="font-display text-[27px] leading-10">{own ? t('ownHeld') : t('own', { kind: khatma.split })}</h2>
              <p className="pb-2 text-base leading-7 text-soft">{own ? t('ownHeldText') : t('ownText')}</p>
              {own ? (
                <ButtonLink variant="outline" href={`/k/${slug}/read/${own.n}`} className="lg:self-start">{board('continue')}</ButtonLink>
              ) : (
                <OwnPart
                  slug={slug}
                  split={khatma.split}
                  holdMinutes={khatma.holdMinutes}
                  parts={boardParts(khatma, open.slice(0, OFFERED), locale)}
                  moreOpen={Math.max(0, open.length - OFFERED)}
                  savedName={await readerName()}
                  listed={khatma.listing === 'public'}
                />
              )}
            </section>
          )}
          <ButtonLink variant="text" href={`/k/${slug}`} className="mt-3 lg:self-start lg:px-0">{!own && open.length > OFFERED ? t('openAll') : t('open')}</ButtonLink>
          <div className="mt-[22px] flex flex-col items-center gap-3.5 lg:hidden">{qr}</div>
          {khatma.isOrganizer && (
            <section className="mt-6 flex flex-col gap-2 border-t border-dotted border-gold pt-5 pb-4 lg:mt-5">
              <h2 className="font-display text-[27px] leading-10">{t('keepTitle')}</h2>
              <p className="text-base leading-7 text-soft">{account ? t('keepSaved') : signInOn() ? t('keepSignIn') : t('keepLink')}</p>
              {!account && signInOn() && <SignInButton next={`/k/${slug}/share`} className="mt-2 self-stretch lg:self-start" />}
              <div className="self-center lg:self-start"><CopyButton value={`${khatmaUrl(locale, slug)}/manage#${await organizerKey(slug)}`} label={manage('keyCopy')} copied={t('copied')} /></div>
            </section>
          )}
        </ArchCard>
        <div className="hidden shrink-0 lg:block">
          <ArchCard className="w-[366px] items-center gap-5 pt-[176px] pb-12">{qr}</ArchCard>
        </div>
      </div>
    </Page>
  )
}
