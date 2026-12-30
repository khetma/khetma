import type { Metadata } from 'next'
import { Amiri_Quran } from 'next/font/google'
import { getTranslations } from 'next-intl/server'
import { cookies } from 'next/headers'
import { Column, Page, TopBar } from '@/components/khatma/chrome'
import { Reader } from '@/components/khatma/reader'
import { Link, redirect } from '@/i18n/navigation'
import { digits, duration } from '@/lib/format'
import { partRange, readerPage } from '@/lib/quran/parts'
import { audioEnabled } from '@/lib/server/audio'
import { loadKhatma, type PartParams } from '@/lib/server/page'
import { PRIVATE } from '@/lib/server/seo'

// Loaded with the page here, and only here: when it comes late, every line of the Quran jumps.
const amiriQuran = Amiri_Quran({ subsets: ['arabic', 'latin'], weight: '400', variable: '--font-amiri-quran' })

type Props = PartParams & { searchParams: Promise<{ p?: string }> }

export async function generateMetadata({ params }: PartParams): Promise<Metadata> {
  const { locale, slug, n } = await params
  const khatma = await loadKhatma(slug)
  const part = (await getTranslations('part'))('name', { kind: khatma.split, n: digits(locale, Number(n) || 0) })
  return { ...PRIVATE, title: (await getTranslations('reader'))('title', { part }) }
}

export default async function ReadPage({ params, searchParams }: Props) {
  const { locale, slug, n } = await params
  const khatma = await loadKhatma(slug)
  const part = khatma.parts[Number(n) - 1]
  if (khatma.status !== 'active' || !(part?.late || (part?.mine && part.status === 'claimed'))) {
    return redirect({ href: `/k/${slug}`, locale })
  }
  const range = partRange(khatma.split, khatma.pagesPerPart, part.n)
  const asked = Number((await searchParams).p)
  const offset = Number.isInteger(asked) && asked >= 1 && asked <= range.pages ? asked - 1 : Math.min(part.pageOffset, range.pages - 1)
  // Wide screens show two pages side by side, like an open mushaf.
  const sheets = [offset, offset + 1].filter((i) => i < range.pages).map((i) => {
    const { page, blocks } = readerPage(range, i)
    return { page, blocks: blocks.map(({ surah, ...block }) => ({ ...block, surah: surah.name })) }
  })
  const names = await getTranslations('part')
  const time = await getTranslations('time')
  const partName = names('name', { kind: khatma.split, n: digits(locale, part.n) })
  return (
    <Page>
      <Column className={amiriQuran.variable}>
        <TopBar
          back={`/k/${slug}`}
          title={partName}
          end={
            part.late ? <span className="px-1.5 text-[15px] text-muted">{time('over')}</span> : (
              <Link href={`/k/${slug}/hold/${part.n}`} className="flex h-11 items-center px-1.5 text-[15px] text-gold">
                {time('left', duration(locale, part.minutesLeft ?? 0))}
              </Link>
            )
          }
        />
        {part.late && <p role="status" className="px-6 pb-3 text-center text-base leading-7 text-balance">{(await getTranslations('reader'))('late')}</p>}
        <Reader
          key={offset}
          slug={slug}
          n={part.n}
          partName={partName}
          offset={offset}
          pages={range.pages}
          sheets={sheets}
          audio={audioEnabled()}
          reciter={Number((await cookies()).get('reciter')?.value) || null}
        />
      </Column>
    </Page>
  )
}
