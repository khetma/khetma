import 'server-only'
import { readFileSync } from 'node:fs'
import path from 'node:path'

/**
 * Quran text and boundaries from the Tanzil Project (tanzil.net), CC BY 3.0.
 * The files in data/quran are verbatim downloads and must never be edited: a test pins their
 * checksums. Everything here only reads and slices them.
 */
export type Surah = { number: number; name: string; tname: string; ayahs: number; start: number }

const FIRST_AYAH = 0
export const TOTAL_AYAHS = 6236
export const TOTAL_PAGES = 604

type QuranData = {
  verses: string[]
  surahs: Surah[]
  /** Index of the first ayah of each page / juz / hizb (0-based ayah index across the Quran). */
  pages: number[]
  juzs: number[]
  hizbs: number[]
}

let cache: QuranData | undefined

const attributes = (tag: string): Record<string, string> =>
  Object.fromEntries([...tag.matchAll(/(\w+)="([^"]*)"/g)].map((m) => [m[1], m[2]]))

function load(): QuranData {
  const dir = path.join(process.cwd(), 'data/quran')
  const verses = readFileSync(path.join(dir, 'quran-uthmani.txt'), 'utf8')
    .split('\n')
    .filter((line) => /^\d+\|\d+\|/.test(line))
    .map((line) => line.slice(line.indexOf('|', line.indexOf('|') + 1) + 1).trimEnd())

  const xml = readFileSync(path.join(dir, 'quran-data.xml'), 'utf8')
  const tags = (name: string) =>
    [...xml.matchAll(new RegExp(`<${name} [^>]*>`, 'g'))].map((m) => attributes(m[0]))

  const surahs = tags('sura').map((s) => ({
    number: Number(s.index),
    name: s.name!,
    tname: s.tname!,
    ayahs: Number(s.ayas),
    start: Number(s.start),
  }))
  const starts = (name: string) =>
    tags(name).map((t) => surahs[Number(t.sura) - 1]!.start + Number(t.aya) - 1)

  const data: QuranData = {
    verses,
    surahs,
    pages: starts('page'),
    juzs: starts('juz'),
    hizbs: starts('quarter').filter((_, i) => i % 4 === 0),
  }
  if (
    data.verses.length !== TOTAL_AYAHS ||
    data.surahs.length !== 114 ||
    data.pages.length !== TOTAL_PAGES ||
    data.juzs.length !== 30 ||
    data.hizbs.length !== 60 ||
    data.pages[0] !== FIRST_AYAH
  ) {
    throw new Error('Quran data files are incomplete')
  }
  return data
}

export const quran = (): QuranData => (cache ??= load())

export function surahOf(ayahIndex: number): Surah {
  const { surahs } = quran()
  let low = 0
  let high = surahs.length - 1
  while (low < high) {
    const middle = Math.ceil((low + high) / 2)
    if (surahs[middle]!.start <= ayahIndex) low = middle
    else high = middle - 1
  }
  return surahs[low]!
}

/** 1-based mushaf page that holds an ayah. */
export function pageOf(ayahIndex: number): number {
  const { pages } = quran()
  let page = pages.length
  while (pages[page - 1]! > ayahIndex) page--
  return page
}
