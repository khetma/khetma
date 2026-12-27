'use client'

import { useLocale, useTranslations } from 'next-intl'
import { useState } from 'react'
import { counted, digits } from '@/lib/format'

const PAGES = 604

/** How much each person reads for a given number of readers. */
export function ReaderShare() {
  const t = useTranslations('home')
  const locale = useLocale()
  const [people, setPeople] = useState(30)
  return (
    <div>
      <label htmlFor="people">{t('sharePeople', { n: digits(locale, people) })}</label>
      <input id="people" type="range" min={3} max={100} value={people} onChange={(event) => setPeople(Number(event.target.value))} />
      <output htmlFor="people">{t('sharePages', counted(locale, Math.round(PAGES / people)))}</output>
      <p>{t('shareAdvice', { split: people <= 30 ? 'juz' : people <= 60 ? 'hizb' : 'page' })}</p>
    </div>
  )
}
