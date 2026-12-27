'use client'

import { useLocale, useTranslations } from 'next-intl'
import { useEffect, useState, useTransition } from 'react'
import { finishAction, savePageAction } from '@/app/actions/khatma.actions'
import { Button } from '@/components/ui/button'
import { FieldError } from '@/components/ui/field'
import { Sheet } from '@/components/ui/sheet'
import { useRouter } from '@/i18n/navigation'
import { callAction } from '@/lib/call-action'
import { digits } from '@/lib/format'
import { cn } from '@/lib/utils'
import { MushafPage, type MushafBlock } from './mushaf-page'
import { Recitation } from './recitation'

/** Two facing pages fit from this width up. Matches Tailwind's `lg`. */
const isWide = () => window.matchMedia('(width >= 64rem)').matches

type Props = {
  slug: string
  n: number
  partName: string
  offset: number
  pages: number
  audio: boolean
  /** The page being read and, for wide screens, the one facing it. */
  sheets: { page: number; blocks: MushafBlock[] }[]
}

export function Reader({ slug, n, partName, offset, pages, audio, sheets }: Props) {
  const t = useTranslations('reader')
  const app = useTranslations('app')
  const locale = useLocale()
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [playing, setPlaying] = useState<string | null>(null)
  const [confirming, setConfirming] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Remembers the page that is on screen, however the reader got to it.
  useEffect(() => {
    callAction(() => savePageAction(slug, n, offset)).catch(() => undefined)
  }, [slug, n, offset])

  const [turning, startTurning] = useTransition()
  const go = (to: number) => startTurning(() => router.push(`/k/${slug}/read/${n}?p=${to + 1}`))
  const finish = () => {
    setConfirming(false)
    startTransition(async () => {
      try {
        const result = await callAction(() => finishAction(slug, n))
        if (!result) return setError(t('lost'))
        router.push(result === 'completed' ? `/k/${slug}/done` : `/k/${slug}`)
        router.refresh()
      } catch {
        setError(app('error'))
      }
    })
  }
  const place = { page: digits(locale, offset + 1), total: digits(locale, pages) }
  const facing = sheets.length > 1
  const steps = [
    { size: 1, show: 'lg:hidden', last: offset + 1 >= pages, label: t('pageOf', place) },
    {
      size: 2,
      show: 'hidden lg:inline-block',
      last: offset + 2 >= pages,
      label: facing ? t('pagesOf', { ...place, next: digits(locale, offset + 2) }) : t('pageOf', place),
    },
  ]
  const step = 'h-[46px] px-2 text-base font-medium text-gold transition-opacity hover:opacity-75 disabled:font-normal disabled:text-disabled disabled:opacity-100 aria-busy:opacity-50'

  return (
    <>
      <h1 className="sr-only">{partName}</h1>
      <div dir="rtl" className="px-2.5 lg:mx-auto lg:grid lg:w-full lg:max-w-[1200px] lg:flex-1 lg:grid-cols-2 lg:px-10 lg:pt-2">
        {sheets.map((sheet, i) => (
          <MushafPage key={sheet.page} {...sheet} playing={playing} className={i ? 'hidden lg:flex' : cn('flex', !facing && 'lg:col-span-2 lg:mx-auto lg:w-1/2')} />
        ))}
      </div>
      <div className="mt-auto flex flex-col gap-4 px-[18px] pt-6 pb-6 lg:sticky lg:bottom-0 lg:mx-auto lg:w-full lg:max-w-[1200px] lg:flex-row lg:flex-wrap lg:items-center lg:justify-between lg:gap-x-10 lg:gap-y-2 lg:bg-bg lg:px-10 lg:pt-4 lg:pb-4">
        <nav className="flex items-center justify-between lg:gap-4">
          <button type="button" className={step} aria-busy={turning} disabled={offset === 0} onClick={() => go(Math.max(0, offset - (isWide() ? 2 : 1)))}>{t('previous')}</button>
          <span className="text-center text-base leading-6">
            {steps.map((s) => <span key={s.size} aria-live="polite" className={s.show}>{s.label}</span>)}
            <span className="block text-sm text-muted">{t('saved')}</span>
          </span>
          {steps.map((s) => (
            <button key={s.size} type="button" className={cn(step, s.show)} aria-busy={turning} disabled={s.last} onClick={() => go(offset + s.size)}>{t('next')}</button>
          ))}
        </nav>
        <div className="flex flex-wrap gap-2.5 lg:w-[460px]">
          {audio && <Recitation visible={() => (isWide() ? sheets : sheets.slice(0, 1)).map(({ page, blocks }) => ({
            page,
            ayahs: blocks.flatMap((block) => block.ayahs.map((ayah) => ayah.key)),
          }))} onAyah={setPlaying} />}
          <Button
            className="flex-[1.5]"
            disabled={pending}
            aria-busy={pending}
            onClick={() => (offset + (isWide() ? 2 : 1) >= pages ? finish() : setConfirming(true))}
          >
            {t('finish')}
          </Button>
        </div>
        <FieldError>{error}</FieldError>
        <p className="text-center text-sm leading-5 text-muted lg:w-full">
          <a href="https://tanzil.net" target="_blank" rel="noopener noreferrer" className="tap underline decoration-dotted underline-offset-4">{t('source')}</a>
        </p>
      </div>
      {confirming && (
        <Sheet labelledBy="finish-title" onClose={() => setConfirming(false)}>
          <h2 id="finish-title" className="font-display text-[34px] leading-[50px] ltr:text-[28px] ltr:leading-10">{t('confirmTitle')}</h2>
          <p className="pt-1 text-[17px] leading-[29px] text-muted">{t('confirmText', { ...place, part: partName })}</p>
          <div className="flex flex-col gap-1.5 pt-6">
            <Button onClick={finish}>{t('confirm')}</Button>
            <Button variant="text" onClick={() => setConfirming(false)}>{t('keepReading')}</Button>
          </div>
        </Sheet>
      )}
    </>
  )
}
