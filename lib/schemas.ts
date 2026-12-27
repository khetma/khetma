import { z } from 'zod'
import { SPLITS } from './quran/splits'

/** Drops control and invisible direction characters (used to spoof names), keeps ZWJ / ZWNJ. */
export const cleanText = (value: string) =>
  value
    .normalize('NFC')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/(?![\u200c\u200d])[\p{Cc}\p{Cf}]/gu, '')
    .replace(/\s+/g, ' ')
    .trim()

const text = (max: number) => z.string().max(max * 4).transform(cleanText).pipe(z.string().max(max))

export const slugSchema = z.string().regex(/^[2-9a-hjkmnp-z]{12}$/)
export const partSchema = z.coerce.number().int().min(1).max(604)
/** An ayah, such as 2:255. */
export const ayahSchema = z.string().regex(/^([1-9]|[1-9]\d|10\d|11[0-4]):[1-9]\d{0,2}$/)
export const readerNameSchema = text(40).pipe(z.string().min(1))

export const createSchema = z.object({
  name: text(80).pipe(z.string().min(1)),
  gender: z.enum(['m', 'f']),
  dua: text(300),
  split: z.enum(SPLITS),
  pagesPerPart: z.coerce.number().int().min(1).max(40),
  holdMinutes: z.coerce.number().int().min(60).max(86_400),
  listed: z.enum(['yes', 'no']).default('no').transform((value) => value === 'yes'),
  targetDate: z.union([z.literal(''), z.iso.date()]).transform((value) => value || null),
})
export type CreateInput = z.infer<typeof createSchema>

export const detailsSchema = createSchema.pick({ name: true, gender: true, dua: true })
export type DetailsInput = z.infer<typeof detailsSchema>

export const reviewSchema = z.object({
  seen: z.array(z.object({ slug: slugSchema, rev: z.number().int().min(0).max(2_147_483_647) })).min(1).max(100),
  answer: z.enum(['public', 'refused']),
})

export const claimSchema = z.object({
  slug: slugSchema,
  parts: z.array(partSchema).min(1).max(60).transform((list) => [...new Set(list)]),
  name: readerNameSchema,
})
