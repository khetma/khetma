'use client'

import { useLocale, useTranslations } from 'next-intl'
import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Sheet } from '@/components/ui/sheet'
import { cn } from '@/lib/utils'

type Reciter = { id: number; name: string; style: string }
const STYLES = ['murattal', 'mujawwad', 'muallim'] as const

/** Everyone who can be chosen, loaded once so that the page can name the current one before anything plays. */
export function useReciters(on: boolean, chosen: number | null) {
  const locale = useLocale()
  const [list, setList] = useState<Reciter[] | 'loading' | 'failed'>('loading')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!on) return
    const leaving = new AbortController()
    fetch(`/api/reciters?locale=${locale}`, { signal: leaving.signal })
      .then(async (response) => setList(response.ok ? await response.json() : 'failed'))
      .catch(() => { if (!leaving.signal.aborted) setList('failed') })
    return () => leaving.abort()
  }, [on, locale, attempt])

  return {
    list,
    // The usual reciter comes first, and is the one until another is chosen.
    current: Array.isArray(list) ? (list.find((item) => item.id === chosen) ?? list[0]) : undefined,
    retry: () => {
      setList('loading')
      setAttempt(attempt + 1)
    },
  }
}

/** Who recites. The choice is remembered on this device. */
export function ReciterSheet({ reciters: { list, current, retry }, onChoose, onClose }: {
  reciters: ReturnType<typeof useReciters>
  onChoose: (id: number) => void
  onClose: () => void
}) {
  const t = useTranslations('reader')
  const locale = useLocale()
  return (
    <Sheet labelledBy="reciter-title" onClose={onClose}>
      <h2 id="reciter-title" className="pb-3 font-display text-[34px] leading-[50px] ltr:text-[28px] ltr:leading-10">{t('reciterTitle')}</h2>
      {Array.isArray(list) ? (
        <ul>
          {list.map(({ id, name, style }) => {
            const on = id === current?.id
            const known = STYLES.find((item) => item === style)
            return (
              <li key={id}>
                <button type="button" aria-pressed={on} onClick={() => onChoose(id)} className={cn('flex min-h-[52px] w-full items-center gap-3 border-b border-dotted py-2 text-start text-[17px]', on ? 'border-gold text-fg' : 'border-idle text-soft hover:text-fg')}>
                  <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" className={cn('shrink-0', on ? 'text-gold' : 'text-idle')}>
                    <circle cx="8" cy="8" r="7" fill="none" stroke="currentColor" />
                    {on && <circle cx="8" cy="8" r="3.6" fill="currentColor" />}
                  </svg>
                  <span>{name}{known && <span className="text-muted">{locale === 'ar' ? '،' : ','} {t(`style.${known}`)}</span>}</span>
                </button>
              </li>
            )
          })}
        </ul>
      ) : (
        <p role="status" className="text-base leading-7 text-muted">{t(list === 'loading' ? 'recitersLoading' : 'recitersFailed')}</p>
      )}
      <div className="flex flex-col pt-4">
        {list === 'failed' && <Button variant="outline" onClick={retry}>{t('retry')}</Button>}
        <Button variant="text" onClick={onClose}>{t('close')}</Button>
      </div>
    </Sheet>
  )
}
