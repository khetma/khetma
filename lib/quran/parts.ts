import 'server-only'
import { pageOf, quran, surahOf, TOTAL_AYAHS, TOTAL_PAGES, type Surah } from './data'
import { partCount, type Split } from './splits'

/** Inclusive ayah range of a part, with the mushaf pages it touches. */
export type PartRange = { from: number; to: number; firstPage: number; lastPage: number; pages: number }

export function partRange(split: Split, pagesPerPart: number, n: number): PartRange {
  if (!Number.isInteger(n) || n < 1 || n > partCount(split, pagesPerPart)) {
    throw new RangeError(`No part ${n}`)
  }
  const { juzs, hizbs, pages } = quran()
  let from: number
  let next: number | undefined
  if (split === 'juz' || split === 'hizb') {
    const starts = split === 'juz' ? juzs : hizbs
    from = starts[n - 1]!
    next = starts[n]
  } else {
    const size = split === 'page' ? 1 : pagesPerPart
    from = pages[(n - 1) * size]!
    next = pages[n * size]
  }
  const to = (next ?? TOTAL_AYAHS) - 1
  const firstPage = pageOf(from)
  const lastPage = pageOf(to)
  return { from, to, firstPage, lastPage, pages: lastPage - firstPage + 1 }
}

export type ReaderBlock = {
  surah: Surah
  /** True when the surah begins here, so its title is drawn. */
  opens: boolean
  bismillah: string | null
  ayahs: { key: string; number: number; text: string }[]
}

/**
 * Tanzil puts the bismillah in front of ayah 1 of every surah except al-Fatihah (where it is
 * ayah 1) and at-Tawbah (which has none). The mushaf shows it on its own line, so it is
 * separated here for display; no character is changed.
 */
export function splitBismillah(surah: number, ayah: number, text: string): [string | null, string] {
  if (ayah !== 1 || surah === 1 || surah === 9) return [null, text]
  const words = text.split(' ')
  return [words.slice(0, 4).join(' '), words.slice(4).join(' ')]
}

/** The ayahs of one mushaf page that belong to the part. `offset` counts from the part's first page. */
export function readerPage(range: PartRange, offset: number): { page: number; blocks: ReaderBlock[] } {
  const { pages, verses } = quran()
  const page = range.firstPage + offset
  if (page > range.lastPage || page < range.firstPage) throw new RangeError(`No page ${offset}`)
  const from = Math.max(range.from, pages[page - 1]!)
  const to = Math.min(range.to, (page < TOTAL_PAGES ? pages[page]! : TOTAL_AYAHS) - 1)
  const blocks: ReaderBlock[] = []
  for (let index = from; index <= to; index++) {
    const surah = surahOf(index)
    const number = index - surah.start + 1
    const [bismillah, text] = splitBismillah(surah.number, number, verses[index]!)
    let block = blocks.at(-1)
    if (block?.surah.number !== surah.number) {
      block = { surah, opens: number === 1, bismillah, ayahs: [] }
      blocks.push(block)
    }
    block!.ayahs.push({ key: `${surah.number}:${number}`, number, text })
  }
  return { page, blocks }
}

export const partSurahs = (range: PartRange): [Surah, Surah] => [surahOf(range.from), surahOf(range.to)]
