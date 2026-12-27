export const SPLITS = ['juz', 'hizb', 'page', 'custom'] as const
export type Split = (typeof SPLITS)[number]

/** How many parts a khatma has. Safe to use in the browser (no Quran data needed). */
export function partCount(split: Split, pagesPerPart: number): number {
  if (split === 'juz') return 30
  if (split === 'hizb') return 60
  if (split === 'page') return 604
  return Math.ceil(604 / pagesPerPart)
}

/** Most parts one device can hold at the same time in one khatma. */
export const MAX_HELD: Record<Split, number> = { juz: 10, hizb: 20, page: 60, custom: 20 }
