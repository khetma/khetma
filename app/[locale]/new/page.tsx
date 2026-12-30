import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import { ArchCard } from '@/components/khatma/arch'
import { Hero, Page, TopBar } from '@/components/khatma/chrome'
import { CreateForm } from '@/components/khatma/create-form'
import type { Locale } from '@/i18n/routing'
import { publicListOn } from '@/lib/server/env'
import { publicPage } from '@/lib/server/seo'

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale }> }): Promise<Metadata> {
  const { locale } = await params
  const t = await getTranslations('create')
  return publicPage('/new', { locale, title: t('metaTitle'), description: t('metaDescription') })
}

export default async function NewKhatmaPage() {
  const t = await getTranslations('create')
  return (
    <Page>
      <div className="lg:hidden"><Hero picture="arch" height="430px" opacity={0.75} /></div>
      <TopBar back="/" />
      <div className="relative z-0 pt-[26px] lg:w-[58vw] lg:py-0">
        <ArchCard plainWide className="pb-7 lg:max-w-[760px] lg:ps-[clamp(18px,4.5vw,64px)] lg:pe-14 lg:pb-16">
          <h1 className="pt-28 text-center font-display text-[44px] leading-[62px] lg:pt-4 lg:text-start lg:text-[64px] lg:leading-[90px] ltr:text-[36px] lg:ltr:text-[56px]">{t('title')}</h1>
          <CreateForm canList={publicListOn()} />
        </ArchCard>
      </div>
    </Page>
  )
}
