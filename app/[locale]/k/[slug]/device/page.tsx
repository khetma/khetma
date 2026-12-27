import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import { ArchCard } from '@/components/khatma/arch'
import { Hero, Page, TopBar } from '@/components/khatma/chrome'
import { QrCode } from '@/components/khatma/qr-code'
import { ShareButton } from '@/components/khatma/share-button'
import { ButtonLink } from '@/components/ui/button'
import { CopyButton } from '@/components/ui/copy-button'
import { redirect } from '@/i18n/navigation'
import { khatmaUrl, loadKhatma, type SlugParams } from '@/lib/server/page'
import { PRIVATE } from '@/lib/server/seo'
import { readerSecret } from '@/lib/server/session'

export async function generateMetadata(): Promise<Metadata> {
  return { ...PRIVATE, title: (await getTranslations('device'))('title') }
}

/** A reader's own link: it carries their claims in this khatma to another browser or phone. */
export default async function DevicePage({ params }: SlugParams) {
  const { locale, slug } = await params
  const khatma = await loadKhatma(slug)
  if (khatma.status !== 'active') redirect({ href: `/k/${slug}`, locale })
  const t = await getTranslations('device')
  const back = (await getTranslations('claim'))('backToKhatma')
  const key = khatma.parts.some((part) => part.mine && part.status === 'claimed') ? await readerSecret(slug) : undefined
  // After the #, so browsers never send it to a server, ours included.
  const url = `${khatmaUrl(locale, slug)}/resume#${key}`
  return (
    <Page>
      <Hero picture="arch" height="430px" wideHeight="100%" opacity={0.75} wideOpacity={0.35} />
      <TopBar back={`/k/${slug}`} wideTitle={back} />
      <div className="relative flex-1 pt-[26px] lg:pt-4 lg:pb-16">
        <ArchCard className="min-h-[calc(100dvh-110px)] items-center gap-5 pb-8 text-center">
          <h1 className="pt-[120px] font-display text-[34px] leading-[50px] text-balance ltr:text-[28px] ltr:leading-10">{key ? t('title') : t('noneTitle')}</h1>
          {key ? (
            <>
              <p className="text-[17px] leading-[29px] text-balance text-muted">{t('text')}</p>
              <div className="flex w-full flex-col items-center gap-2.5">
                <ShareButton url={url} title={t('title')} className="w-full" />
                <CopyButton value={url} label={t('copy')} copied={t('copied')} />
              </div>
              <QrCode value={url} label={t('qr')} />
              <p className="text-[15px] leading-[25px] text-muted">{t('scan')}</p>
              <p className="w-full border-t border-dotted border-gold pt-5 text-[15px] leading-[25px] text-balance">{t('warning')}</p>
            </>
          ) : (
            <>
              <p className="text-[17px] leading-[29px] text-balance text-muted">{t('none1')}</p>
              <p className="text-[17px] leading-[29px] text-balance">{t('none2')}</p>
              <ButtonLink variant="outline" href={`/k/${slug}`} className="mt-2 w-full">{back}</ButtonLink>
            </>
          )}
        </ArchCard>
      </div>
    </Page>
  )
}
