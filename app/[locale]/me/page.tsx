import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import { AccountActions } from '@/components/khatma/account-actions'
import { Column, Hero, Page, TopBar } from '@/components/khatma/chrome'
import { KhatmaRow } from '@/components/khatma/khatma-row'
import { SignInButton } from '@/components/khatma/sign-in'
import { ButtonLink } from '@/components/ui/button'
import type { Locale } from '@/i18n/routing'
import { digits } from '@/lib/format'
import { khatmasFor, type MyKhatma } from '@/lib/server/account.service'
import { isAdminEmail, publicListOn, signInOn } from '@/lib/server/env'
import { PRIVATE } from '@/lib/server/seo'
import { currentAccount, MY_LIMIT, myKeys } from '@/lib/server/session'

export async function generateMetadata(): Promise<Metadata> {
  return { ...PRIVATE, title: (await getTranslations('me'))('title') }
}

/** The khatmas this visitor created or reads in. Works without signing in, for this browser only. */
export default async function MyKhatmasPage({ params, searchParams }: {
  params: Promise<{ locale: Locale }>
  searchParams: Promise<{ signin?: string }>
}) {
  const { locale } = await params
  const t = await getTranslations('me')
  const names = await getTranslations('part')
  const board = await getTranslations('khatma')
  const manage = await getTranslations('manage')
  const account = await currentAccount()
  const all = (await khatmasFor(await myKeys())).slice(0, MY_LIMIT)
  const num = (value: number) => digits(locale, value)
  const status = ({ status: state, counts }: MyKhatma) =>
    state === 'completed' ? manage('completed') : state === 'closed' ? t('closed')
      : board('status', { doneCount: counts.done, readingCount: counts.reading, openCount: counts.open, done: num(counts.done), total: num(counts.total), reading: num(counts.reading), open: num(counts.open) })
  const small = 'px-3 text-[15px]'
  return (
    <Page>
      <Hero picture="arch" height="300px" wideHeight="440px" opacity={0.7} />
      <TopBar back="/" />
      <Column className="gap-9 px-5 pt-24 pb-14 lg:shell lg:pt-[110px] lg:pb-24">
        <h1 className="text-center font-display text-[42px] leading-[58px] lg:text-start lg:text-[64px] lg:leading-[90px] ltr:text-[34px] lg:ltr:text-[52px]">{t('title')}</h1>
        {(await searchParams).signin === 'failed' && !account && <p role="alert" className="text-[17px] leading-7 text-danger">{t('failed')}</p>}
        {account ? (
          <section className="flex flex-col gap-1 border-t border-dotted border-gold pt-5 lg:flex-row lg:items-center lg:justify-between lg:gap-8">
            <p className="min-w-0 text-[17px] leading-7">{t('signedIn')} <bdi dir="ltr" className="break-all text-gold">{account.email}</bdi></p>
            <div className="flex flex-wrap items-center">
              {isAdminEmail(account.email) && <ButtonLink variant="text" href="/admin" className="px-2">{t('admin')}</ButtonLink>}
              <AccountActions />
            </div>
          </section>
        ) : signInOn() && (
          <section className="flex flex-col gap-4 border-t border-dotted border-gold pt-6 lg:flex-row lg:items-center lg:justify-between lg:gap-12">
            <div className="flex max-w-[620px] flex-col gap-1">
              <h2 className="font-display text-[27px] leading-10">{t('keepTitle')}</h2>
              <p className="text-base leading-7 text-soft">{t('keepText')}</p>
              <p className="text-[15px] leading-6 text-muted">{t('browserHint')}</p>
            </div>
            <SignInButton next="/me" className="shrink-0" />
          </section>
        )}
        {all.length ? (
          <ul className="grid gap-x-12 gap-y-9 md:grid-cols-2">
            {all.map((khatma) => (
              <KhatmaRow key={khatma.slug} name={khatma.name} status={status(khatma)} counts={khatma.counts}>
                {khatma.status === 'active' && khatma.mine.length > 0 && (
                  <ButtonLink variant="outline" href={`/k/${khatma.slug}/read/${khatma.mine[0]}`} className="min-h-11 px-5 text-[15px]">
                    {t('read', { part: names('name', { kind: khatma.split, n: num(khatma.mine[0]!) }) })}
                  </ButtonLink>
                )}
                <ButtonLink variant="text" href={`/k/${khatma.slug}`} className={small}>{t('open')}</ButtonLink>
                {khatma.organizer && <ButtonLink variant="text" href={`/k/${khatma.slug}/manage`} className={small}>{board('manage')}</ButtonLink>}
              </KhatmaRow>
            ))}
          </ul>
        ) : (
          <section className="flex flex-col items-center gap-5 py-6 text-center lg:items-start lg:text-start">
            <p className="max-w-[560px] text-[19px] leading-8 text-soft">{account ? t('empty') : t('emptyHere')}</p>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <ButtonLink href="/new" arrow>{t('start')}</ButtonLink>
              {publicListOn() && <ButtonLink variant="text" href="/open">{t('join')}</ButtonLink>}
            </div>
          </section>
        )}
      </Column>
    </Page>
  )
}
