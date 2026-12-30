import { z } from 'zod'
import { cleanText } from './clean-text'
import { SPLITS } from './quran/splits'

const text = (max: number) => z.string().max(max * 4).transform(cleanText).pipe(z.string().max(max))

export const slugSchema = z.string().regex(/^[2-9a-hjkmnp-z]{12}$/)
export const partSchema = z.coerce.number().int().min(1).max(604)
/** An ayah, such as 2:255. */
export const ayahSchema = z.string().regex(/^([1-9]|[1-9]\d|10\d|11[0-4]):[1-9]\d{0,2}$/)
/** With at least one letter or number, so that no name is invisible. */
const nameText = (max: number) => text(max).pipe(z.string().regex(/[\p{L}\p{N}]/u))
export const readerNameSchema = nameText(40)

/** A day from yesterday (it may still be yesterday where they live) to five years from now. */
const soon = (date: string) => {
  const days = (Date.parse(date) - Date.now()) / 86_400_000
  return days > -2 && days < 5 * 366
}

export const createSchema = z.object({
  name: nameText(80),
  gender: z.enum(['m', 'f']),
  dua: text(300),
  split: z.enum(SPLITS),
  pagesPerPart: z.coerce.number().int().min(1).max(40),
  holdMinutes: z.coerce.number().int().min(60).max(86_400),
  listed: z.enum(['yes', 'no']).default('no').transform((value) => value === 'yes'),
  targetDate: z.union([z.literal(''), z.iso.date().refine(soon)]).transform((value) => value || null),
})
export type CreateInput = z.infer<typeof createSchema>

export const detailsSchema = createSchema.pick({ name: true, gender: true, dua: true })
export type DetailsInput = z.infer<typeof detailsSchema>

export const reviewSchema = z.object({
  seen: z.array(z.object({ slug: slugSchema, rev: z.number().int().min(0).max(2_147_483_647) })).min(1).max(100),
  answer: z.enum(['public', 'refused']),
})

export const reportedSchema = z.object({ kind: z.enum(['k', 'm']), slug: slugSchema })

export const claimSchema = z.object({
  slug: slugSchema,
  parts: z.array(partSchema).min(1).max(60).transform((list) => [...new Set(list)]),
  name: readerNameSchema,
})
