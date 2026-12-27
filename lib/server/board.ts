import 'server-only'
import type { BoardPart } from '@/components/khatma/khatma-board'
import type { Locale } from '@/i18n/routing'
import { partRange, partSurahs } from '@/lib/quran/parts'
import type { loadKhatma } from './page'

type Khatma = Awaited<ReturnType<typeof loadKhatma>>

/** The parts as the browser needs them. Only open ones say what is in them: the rest can't be chosen. */
export const boardParts = (khatma: Pick<Khatma, 'split' | 'pagesPerPart'>, parts: Khatma['parts'], locale: Locale): BoardPart[] =>
  parts.map(({ n, status, reader, minutesLeft, mine }) => {
    if (status !== 'open') return { n, status, reader, minutesLeft, mine }
    const range = partRange(khatma.split, khatma.pagesPerPart, n)
    const [from, to] = partSurahs(range).map((surah) => (locale === 'ar' ? surah.name : surah.tname))
    return { n, status, reader, minutesLeft, mine, about: { from: from!, to: to!, pages: range.pages } }
  })
