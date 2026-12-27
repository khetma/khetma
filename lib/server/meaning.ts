import 'server-only'
import { z } from 'zod'
import { get } from './audio'

/** `source` is the book, and has to be shown with the text. */
export type Meaning = { text: string; source: string }

const booksSchema = (field: 'tafsirs' | 'translations') =>
  z.object({ [field]: z.array(z.object({ id: z.number(), name: z.string(), language_name: z.string(), translated_name: z.object({ name: z.string() }).optional() })) })
const textSchema = (field: 'tafsirs' | 'translations') => z.object({ [field]: z.array(z.object({ text: z.string() })) })

/**
 * Arabic readers get a short tafsir, English readers a translation. The first book that Quran
 * Foundation offers is used: their testing keys don't have al-Muyassar, so Jalalayn stands in there.
 */
const BOOKS = {
  ar: { field: 'tafsirs', language: 'arabic', ids: [16, 926] },
  en: { field: 'translations', language: 'english', ids: [85, 20] },
} as const

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' }

/** The answers can hold HTML. Only its words are kept, without footnote numbers. */
export const plainText = (html: string) =>
  html
    .replace(/<sup\b[^>]*>.*?<\/sup>/gis, '')
    .replace(/<\/(p|h\d|li|div)>|<br\s*\/?>/gi, '\n')
    .replace(/<[^>]*>/g, '')
    .replace(/&(?:#(\d{1,6})|(\w+));/g, (all, code: string | undefined, name: string | undefined) =>
      code ? String.fromCodePoint(Math.min(Number(code), 0x10ffff)) : (ENTITIES[name!] ?? all))
    .replace(/[ \t]+/g, ' ')
    .replace(/\s*\n\s*/g, '\n')
    .trim()

/** What an ayah means, or null when the book has nothing for it. */
export async function meaning(ayah: string, locale: 'ar' | 'en'): Promise<Meaning | null> {
  const { field, language, ids } = BOOKS[locale]
  const books = (await get(`/resources/${field}?language=${locale}`, booksSchema(field)))[field]!.filter((item) => item.language_name === language)
  const book = ids.map((id) => books.find((item) => item.id === id)).find(Boolean)
  if (!book) return null
  const [found] = (await get(`/quran/${field}/${book.id}?verse_key=${ayah}`, textSchema(field)))[field]!
  const text = plainText(found?.text ?? '')
  return text ? { text, source: book.translated_name?.name ?? book.name } : null
}
