import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import { Column, Hero, Page, TopBar } from '@/components/khatma/chrome'
import { ListingChoice } from '@/components/khatma/listing-choice'
import { CloseKhatma, HideKey, ManageRow, Unlock } from '@/components/khatma/manage-actions'
import { DeleteKhatma, EditDetails, NameRow } from '@/components/khatma/manage-details'
import { StartMore } from '@/components/khatma/more-khatmas'
import { ProgressBar } from '@/components/khatma/progress-bar'
import { CopyButton } from '@/components/ui/copy-button'
import { UserText } from '@/components/ui/user-text'
import { digits, duration } from '@/lib/format'
import { publicListOn } from '@/lib/server/env'
import { khatmaUrl, loadKhatma, type SlugParams } from '@/lib/server/page'
import { PRIVATE } from '@/lib/server/seo'
import { organizerKey } from '@/lib/server/session'

export async function generateMetadata(): Promise<Metadata> {
  return { ...PRIVATE, title: (await getTranslations('manage'))('title') }
}

export default async function ManagePage({ params }: SlugParams) {
  const { locale, slug } = await params
  const khatma = await loadKhatma(slug)
  const t = await getTranslations('manage')
  if (!khatma.isOrganizer) {
    return (
      <Page>
        <Hero picture="arch" height="430px" opacity={0.7} />
        <TopBar back={`/k/${slug}`} title={t('title')} />
        <Column className="px-7 pt-[200px]"><Unlock slug={slug} /></Column>
      </Page>
    )
  }
  const names = await getTranslations('part')
  const time = await getTranslations('time')
  const status = await getTranslations('khatma')
  const share = await getTranslations('share')
  const num = (value: number) => digits(locale, value)
  const { counts } = khatma
  const active = khatma.status === 'active'
  const reading = khatma.parts
    .filter((part) => part.status === 'claimed')
    .sort((a, b) => a.minutesLeft! - b.minutesLeft!)
  const people = [...new Set(khatma.parts.flatMap((part) => part.reader ?? []))].sort((a, b) => a.localeCompare(b, locale))
  const section = 'border-t border-dotted border-gold pt-[22px]'
  const heading = 'font-display text-[27px] leading-10'
  return (
    <Page>
      <HideKey />
      <Hero picture="arch" height="300px" wideHeight="440px" opacity={0.7} />
      <TopBar back={`/k/${slug}`} title={t('title')} />
      <Column className="gap-[30px] px-5 pt-28 pb-7 lg:shell lg:grid lg:grid-cols-[minmax(0,1fr)_400px] lg:content-start lg:gap-x-20 lg:gap-y-12 lg:pt-[120px] lg:pb-20">
        <div className="flex flex-col gap-3.5 lg:col-span-2">
          <h1 className="text-center font-display text-[38px] leading-[53px] text-balance lg:text-start lg:text-[60px] lg:leading-[84px] ltr:text-[28px] ltr:leading-10 lg:ltr:text-5xl lg:ltr:leading-[68px]"><UserText>{khatma.name}</UserText></h1>
          <p className="text-center text-[17px] leading-[26px] lg:text-start lg:text-xl">
            {active
              ? status('status', { doneCount: counts.done, readingCount: counts.reading, openCount: counts.open, done: num(counts.done), total: num(counts.total), reading: num(counts.reading), open: num(counts.open) })
              : khatma.status === 'closed' ? status('closed') : t('completed')}
          </p>
          <ProgressBar counts={counts} />
        </div>
        <div className="contents lg:flex lg:min-w-0 lg:flex-col lg:gap-9">
        {active && (
          <section className="min-w-0">
            <h2 className={heading}>{t('reading', { kind: khatma.split })}</h2>
            <p className="mb-3.5 text-[15px] leading-6 text-muted">
              {reading.length ? t('hint', { kind: khatma.split, time: time('within', duration(locale, khatma.holdMinutes)) }) : t('none')}
            </p>
            <ul>
              {reading.map((part) => (
                <ManageRow
                  key={part.n}
                  slug={slug}
                  n={part.n}
                  number={num(part.n)}
                  part={names('name', { kind: khatma.split, n: num(part.n) })}
                  reader={part.reader ?? t('noName')}
                  left={time('remains', duration(locale, part.minutesLeft ?? 0))}
                />
              ))}
            </ul>
          </section>
        )}
        {khatma.canEdit && (
          <section className={section}>
            <h2 className={heading}>{t('detailsTitle')}</h2>
            <p className="text-base leading-[26px] text-muted">{t('detailsText')}</p>
            <EditDetails slug={slug} name={khatma.name} gender={khatma.gender} dua={khatma.dua} />
          </section>
        )}
        {people.length > 0 && (
          <section className={section}>
            <h2 className={heading}>{t('namesTitle')}</h2>
            <p className="mb-3.5 text-base leading-[26px] text-muted">{t('namesText')}</p>
            <ul>{people.map((name) => <NameRow key={name} slug={slug} name={name} />)}</ul>
          </section>
        )}
        </div>
        <div className="contents lg:flex lg:flex-col lg:gap-9">
        <section className="border-t border-dotted border-gold pt-[22px] lg:border-0 lg:pt-0">
          <h2 className={heading}>{t('keyTitle')}</h2>
          <p className="mt-2 mb-4 text-base leading-[26px] text-muted">{t('keyText')}</p>
          {/* The key sits after #, which browsers never send to a server or write to its logs. */}
          <CopyButton value={`${khatmaUrl(locale, slug)}/manage#${await organizerKey(slug)}`} label={t('keyCopy')} copied={share('copied')} outline />
        </section>
        {active && khatma.canEdit && <div className="border-t border-dotted border-gold pt-[22px]"><StartMore slug={slug} memorialSlug={khatma.memorialSlug} gender={khatma.gender} /></div>}
        {active && publicListOn() && khatma.canEdit && (
          <section className="flex flex-col gap-2 border-t border-dotted border-gold pt-[22px]">
            <h2 className={heading}>{t('listingTitle')}</h2>
            <ListingChoice slug={slug} listing={khatma.listing} />
          </section>
        )}
        {active && (
          <section className="flex flex-col gap-2 border-t border-dotted border-gold pt-[22px]">
            <h2 className={heading}>{t('closeTitle')}</h2>
            <p className="mb-2 text-base leading-[26px] text-muted">
              {t('closeText')} {t('closeLeft', { n: num(counts.total - counts.done) })}
            </p>
            <CloseKhatma slug={slug} />
          </section>
        )}
        <section className="flex flex-col gap-2 border-t border-dotted border-gold pt-[22px]">
          <h2 className={heading}>{t('deleteTitle')}</h2>
          <p className="mb-2 text-base leading-[26px] text-muted">{t('deleteText')}</p>
          <DeleteKhatma slug={slug} />
        </section>
        </div>
      </Column>
    </Page>
  )
}
