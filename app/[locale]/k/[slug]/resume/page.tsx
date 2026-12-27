import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import { Column, Hero, Page, TopBar } from '@/components/khatma/chrome'
import { Resume } from '@/components/khatma/resume'
import { loadKhatma, type SlugParams } from '@/lib/server/page'
import { PRIVATE } from '@/lib/server/seo'

export async function generateMetadata(): Promise<Metadata> {
  return { ...PRIVATE, title: (await getTranslations('device'))('title') }
}

export default async function ResumePage({ params }: SlugParams) {
  const { slug } = await params
  const { split } = await loadKhatma(slug)
  return (
    <Page>
      <Hero picture="arch" height="430px" opacity={0.7} />
      <TopBar back={`/k/${slug}`} wideTitle={(await getTranslations('claim'))('backToKhatma')} />
      <Column className="px-7 pt-[200px]"><Resume slug={slug} split={split} /></Column>
    </Page>
  )
}
