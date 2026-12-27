'use client'

import { useLocale, useTranslations } from 'next-intl'
import { useState } from 'react'
import { digits } from '@/lib/format'
import type { Split } from '@/lib/quran/splits'
import { ClaimSheet } from './claim-sheet'
import type { BoardPart } from './khatma-board'

/** Lets whoever is about to send the link take a part first, without leaving for the khatma page. */
export function OwnPart({ slug, split, holdMinutes, parts, moreOpen, savedName, listed }: {
  slug: string
  split: Split
  holdMinutes: number
  /** Open parts to choose from. */
  parts: BoardPart[]
  moreOpen: number
  savedName: string
  listed: boolean
}) {
  const names = useTranslations('part')
  const locale = useLocale()
  const [picked, setPicked] = useState<number | null>(null)
  return (
    <>
      <ul className="grid grid-cols-6 border-s border-t border-line lg:grid-cols-10">
        {parts.map(({ n }) => (
          <li key={n} className="flex">
            <button
              type="button"
              onClick={() => setPicked(n)}
              aria-label={names('name', { kind: split, n: digits(locale, n) })}
              className="h-12 w-full border-e border-b border-line font-display text-2xl leading-none text-gold transition-colors hover:bg-fill hover:text-on-fill active:bg-fill active:text-on-fill"
            >
              {digits(locale, n)}
            </button>
          </li>
        ))}
      </ul>
      {picked !== null && (
        <ClaimSheet slug={slug} split={split} holdMinutes={holdMinutes} first={picked} parts={parts} moreOpen={moreOpen} savedName={savedName} listed={listed} onClose={() => setPicked(null)} />
      )}
    </>
  )
}
