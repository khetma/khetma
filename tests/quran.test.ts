import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { quran, TOTAL_AYAHS } from '@/lib/quran/data'
import { partRange, readerPage, splitBismillah } from '@/lib/quran/parts'
import { partCount, type Split } from '@/lib/quran/splits'

const sha256 = (file: string) => createHash('sha256').update(readFileSync(`data/quran/${file}`)).digest('hex')

describe('Quran text', () => {
  // Tanzil's licence allows verbatim copies only. If this fails, restore the files; never update the hash
  // unless the new file was downloaded from tanzil.net.
  it('is exactly what Tanzil published', () => {
    expect(sha256('quran-uthmani.txt')).toBe('6933e133dd56db778c801bf738848454e43648105a151e8d84d86a7cae39ec5f')
    expect(sha256('quran-data.xml')).toBe('8867c1d88191472adec9db694b3cd9f135b1a2ef580574d32cf888dcb22c5c7a')
  })

  it('keeps the bismillah whole when it is shown on its own line', () => {
    const { surahs, verses } = quran()
    const plain = (text: string) => text.normalize('NFD').replace(/[\p{M}ـ]/gu, '').replace(/ٱ/g, 'ا')
    let split = 0
    for (const surah of surahs) {
      const source = verses[surah.start]!
      const [bismillah, text] = splitBismillah(surah.number, 1, source)
      if (!bismillah) {
        expect(text).toBe(source)
        continue
      }
      split++
      expect(plain(bismillah)).toBe('بسم الله الرحمن الرحيم')
      expect(text.length).toBeGreaterThan(0)
      expect(`${bismillah} ${text}`).toBe(source)
    }
    expect(split).toBe(112)
  })

  const splits: [Split, number][] = [['juz', 1], ['hizb', 1], ['page', 1], ['custom', 3], ['custom', 5], ['custom', 7], ['custom', 40]]
  it.each(splits)('%s (%i pages) gives every ayah to exactly one reader, in order', (split, pagesPerPart) => {
    const { verses, surahs } = quran()
    const shown: string[] = []
    for (let n = 1; n <= partCount(split, pagesPerPart); n++) {
      const range = partRange(split, pagesPerPart, n)
      for (let offset = 0; offset < range.pages; offset++) {
        for (const block of readerPage(range, offset).blocks) {
          for (const ayah of block.ayahs) {
            const index = surahs[block.surah.number - 1]!.start + ayah.number - 1
            expect(index).toBe(shown.length)
            shown.push(ayah.number === 1 && block.bismillah ? `${block.bismillah} ${ayah.text}` : ayah.text)
          }
        }
      }
    }
    expect(shown.length).toBe(TOTAL_AYAHS)
    expect(shown).toEqual(verses)
  })

  it('refuses parts and pages that do not exist', () => {
    expect(() => partRange('juz', 1, 31)).toThrow(RangeError)
    expect(() => partRange('juz', 1, 0)).toThrow(RangeError)
    expect(() => readerPage(partRange('page', 1, 1), 1)).toThrow(RangeError)
  })
})
