'use client'

import { useLocale, useTranslations } from 'next-intl'
import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { PlayIcon } from '@/components/ui/icons'
import { Sheet } from '@/components/ui/sheet'
import { digits } from '@/lib/format'

type Answer = { text: string; source: string } | 'loading' | 'none' | 'failed'

/** One ayah: what it means, and listening from it. */
export function AyahSheet({ ayah, surah, onListen, onClose }: {
  ayah: { key: string; number: number; text: string }
  surah: string
  onListen: () => void
  onClose: () => void
}) {
  const t = useTranslations('reader')
  const locale = useLocale()
  const [answer, setAnswer] = useState<Answer>('loading')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const leaving = new AbortController()
    fetch(`/api/meaning/${ayah.key}?locale=${locale}`, { signal: leaving.signal })
      .then(async (response) => setAnswer(response.ok ? await response.json() : response.status === 404 ? 'none' : 'failed'))
      .catch(() => { if (!leaving.signal.aborted) setAnswer('failed') })
    return () => leaving.abort()
  }, [ayah.key, locale, attempt])

  return (
    <Sheet labelledBy="ayah-title" onClose={onClose}>
      <div className="flex flex-col gap-5">
        <h2 id="ayah-title" className="font-display text-[28px] leading-[42px] ltr:text-2xl">{t('ayahTitle', { surah, number: digits(locale, ayah.number), key: ayah.key })}</h2>
        <p lang="ar" dir="rtl" tabIndex={0} className="max-h-[30dvh] overflow-y-auto font-quran text-[23px] leading-[48px]">{ayah.text}</p>
        <Button className="gap-2.5" onClick={onListen}><PlayIcon playing={false} className="fill-current" />{t('listenFrom')}</Button>
        <section aria-live="polite" className="flex flex-col gap-2 border-t border-dotted border-gold pt-4">
          <h3 className="font-display text-2xl leading-9 text-gold">{t('meaning')}</h3>
          {typeof answer === 'object' ? (
            <>
              <p className="text-[17px] leading-8 whitespace-pre-line">{answer.text}</p>
              <p className="text-sm leading-6 text-muted">{t('meaningSource', { source: answer.source })}</p>
            </>
          ) : (
            <p className="text-base leading-7 text-muted">{t(answer === 'loading' ? 'meaningLoading' : answer === 'none' ? 'meaningNone' : 'meaningFailed')}</p>
          )}
          {answer === 'failed' && (
            <Button variant="text" className="self-start px-0" onClick={() => { setAnswer('loading'); setAttempt(attempt + 1) }}>{t('retry')}</Button>
          )}
        </section>
        <Button variant="text" onClick={onClose}>{t('close')}</Button>
      </div>
    </Sheet>
  )
}
