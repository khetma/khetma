'use client'

import { useLocale, useTranslations } from 'next-intl'
import { useEffect, useLayoutEffect, useRef, useState, useTransition } from 'react'
import { finishAction, savePageAction } from '@/app/actions/khatma.actions'
import { Button } from '@/components/ui/button'
import { DownIcon, PlayIcon } from '@/components/ui/icons'
import { FieldError } from '@/components/ui/field'
import { Sheet } from '@/components/ui/sheet'
import { useRouter } from '@/i18n/navigation'
import { callAction } from '@/lib/call-action'
import { digits } from '@/lib/format'
import { setFinished } from '@/lib/just-finished'
import { cn } from '@/lib/utils'
import { MushafPage, type MushafBlock } from './mushaf-page'
import { AyahSheet } from './ayah-sheet'
import { useRecitation } from './recitation'
import { ReciterSheet, useReciters } from './reciter-sheet'

/** Two facing pages fit from this width up. Matches Tailwind's `lg`. */
const isWide = () => window.matchMedia('(width >= 64rem)').matches

/** The page a button on the page before led to. */
let turnedTo: number | null = null

type Props = {
  slug: string
  n: number
  partName: string
  offset: number
  pages: number
  /** Listening and meanings are available. */
  audio: boolean
  /** The reciter chosen on this device. */
  reciter: number | null
  /** The page being read and, for wide screens, the one facing it. */
  sheets: { page: number; blocks: MushafBlock[] }[]
}

export function Reader({ slug, n, partName, offset, pages, audio, reciter: savedReciter, sheets }: Props) {
  const t = useTranslations('reader')
  const app = useTranslations('app')
  const locale = useLocale()
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [picked, setPicked] = useState<string | null>(null)
  const [reciter, setReciter] = useState(savedReciter)
  const [choosing, setChoosing] = useState(false)
  const reciters = useReciters(audio, reciter)
  const [turning, startTurning] = useTransition()
  const placeOf = (at: number) => `${slug}/${n}/${at}`
  const turnTo = (to: number) => {
    turnedTo = to
    startTurning(() => router.push(`/k/${slug}/read/${n}?p=${to + 1}`))
    return placeOf(to)
  }
  const recitation = useRecitation(placeOf(offset), savedReciter, () => (isWide() ? sheets : sheets.slice(0, 1)).map(({ page, blocks }) => ({
    page,
    ayahs: blocks.flatMap((block) => block.ayahs.map((ayah) => ayah.key)),
  })), () => {
    const to = offset + (isWide() ? 2 : 1)
    return to < pages ? turnTo(to) : null
  })
  const go = (to: number) => {
    const place = turnTo(to)
    if (recitation.state === 'playing' || recitation.state === 'loading') recitation.carryTo(place)
  }
  const chooseReciter = (id: number) => {
    document.cookie = `reciter=${id}; path=/; max-age=31536000; samesite=lax`
    setReciter(id)
    setChoosing(false)
    void recitation.choose(id)
  }
  const pickedBlock = picked === null ? undefined : sheets.flatMap((sheet) => sheet.blocks).find((block) => block.ayahs.some((ayah) => ayah.key === picked))
  const pickedAyah = pickedBlock?.ayahs.find((ayah) => ayah.key === picked)
  const [confirming, setConfirming] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Remembers the page that is on screen, however the reader got to it.
  useEffect(() => {
    callAction(() => savePageAction(slug, n, offset)).catch(() => undefined)
  }, [slug, n, offset])

  // The Quran font can arrive after the text, and every line would then move. The paper shows at once, the words with their font.
  const paper = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const sheet = paper.current
    const text = sheet?.querySelector('p')
    if (!sheet || !text) return
    const font = `23px ${getComputedStyle(text).fontFamily}`
    const show = () => { sheet.dataset.ready = '' }
    if (document.fonts.check(font, 'ٱ ')) show()
    else void document.fonts.load(font, 'ٱ ').then(show, show)
  }, [])

  // Each page is a new one, so the button that was pressed is gone. Reading goes on at the top of the page.
  useEffect(() => {
    if (turnedTo === offset) document.querySelector<HTMLElement>('[data-sheet]')?.focus({ preventScroll: true })
    turnedTo = null
  }, [offset])

  const finish = () => {
    setConfirming(false)
    startTransition(async () => {
      try {
        const result = await callAction(() => finishAction(slug, n))
        if (!result) return setError(t('lost'))
        if (result === 'rate_limited') return setError(app('rateLimited'))
        setFinished(slug, n)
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
  const step = 'h-[46px] lg:h-11 px-2 text-base font-medium text-gold transition-opacity hover:opacity-75 disabled:font-normal disabled:text-disabled disabled:opacity-100 aria-busy:opacity-50'

  return (
    <>
      <h1 className="sr-only">{partName}</h1>
      {audio && <p className="px-4 pb-2 text-center text-sm leading-6 text-muted">{t('ayahHint')}</p>}
      <div ref={paper} dir="rtl" className="await-font px-2.5 lg:mx-auto lg:grid lg:w-full lg:max-w-[1200px] lg:flex-1 lg:grid-cols-2 lg:px-10 lg:pt-2">
        {sheets.map((sheet, i) => (
          <MushafPage key={sheet.page} {...sheet} label={t('pageOf', { page: digits(locale, offset + i + 1), total: digits(locale, pages) })} playing={recitation.ayah} ayahLabel={(number) => t('ayahLabel', { number: digits(locale, number) })} onAyah={audio ? setPicked : undefined} className={i ? 'hidden lg:flex' : cn('flex', !facing && 'lg:col-span-2 lg:mx-auto lg:w-1/2')} />
        ))}
      </div>
      {/* Wide screens: one slim row that stays in view, so it covers as little of the page as it can. */}
      <div className="mt-auto flex flex-col gap-4 px-[18px] pt-6 lg:sticky lg:bottom-0 lg:mx-auto lg:w-full lg:max-w-[1200px] lg:flex-row lg:flex-wrap lg:items-center lg:justify-between lg:gap-x-8 lg:gap-y-1 lg:bg-bg lg:px-10 lg:py-2">
        <nav className="flex items-center justify-between lg:gap-3">
          <button type="button" className={step} aria-busy={turning} disabled={offset === 0} onClick={() => go(Math.max(0, offset - (isWide() ? 2 : 1)))}>{t('previous')}</button>
          <span className="text-center text-base leading-6">
            {steps.map((s) => <span key={s.size} aria-live="polite" className={s.show}>{s.label}</span>)}
            <span className="block text-sm text-muted lg:hidden">{t('saved')}</span>
          </span>
          {steps.map((s) => (
            <button key={s.size} type="button" className={cn(step, s.show)} aria-busy={turning} disabled={s.last} onClick={() => go(offset + s.size)}>{t('next')}</button>
          ))}
        </nav>
        <div className="flex flex-wrap gap-2.5 lg:flex-nowrap lg:items-center">
          {audio && (
            <>
              <Button variant="outline" className="flex-1 gap-2.5 px-3 lg:min-h-11 lg:flex-none lg:px-7" aria-busy={recitation.state === 'loading'} disabled={recitation.state === 'loading'} onClick={recitation.toggle}>
                <PlayIcon playing={recitation.state === 'playing'} />
                {recitation.state === 'playing' ? t('pause') : t('listen')}
              </Button>
              <div className="order-last flex w-full flex-col items-stretch gap-1 lg:order-first lg:w-auto lg:flex-row lg:items-center lg:gap-3">
                <p role="status" className="text-center text-sm leading-5 text-danger empty:hidden lg:max-w-[150px] xl:max-w-none">{recitation.state === 'failed' && t('audioError')}</p>
                <button type="button" aria-haspopup="dialog" onClick={() => setChoosing(true)} className="flex min-h-11 items-center justify-center gap-2.5 rounded-full border border-line-strong px-5 text-[15px] text-fg transition-colors hover:border-gold hover:text-gold lg:max-w-[300px]">
                  <span className="min-w-0 truncate">
                    {reciters.current ? <><span className="text-gold">{t('reciter')}</span> {reciters.current.name}</> : t('reciterChoose')}
                  </span>
                  <DownIcon />
                </button>
              </div>
            </>
          )}
          <Button
            className="flex-[1.5] lg:min-h-11 lg:flex-none lg:px-12"
            disabled={pending}
            aria-busy={pending}
            onClick={() => (offset + (isWide() ? 2 : 1) >= pages ? finish() : setConfirming(true))}
          >
            {t('finish')}
          </Button>
        </div>
        <FieldError>{error}</FieldError>
      </div>
      <p className="px-[18px] pt-4 pb-6 text-center text-sm leading-5 text-muted lg:pt-2">
        <span className="hidden lg:inline">{t('saved')}. </span>
        <a href="https://tanzil.net" target="_blank" rel="noopener noreferrer" className="tap underline decoration-dotted underline-offset-4">{t('source')}</a>
        {audio && <>{'. '}<a href="https://quran.foundation" target="_blank" rel="noopener noreferrer" className="tap underline decoration-dotted underline-offset-4">{t('recitationSource')}</a></>}
      </p>
      {pickedBlock && pickedAyah && (
        <AyahSheet
          key={pickedAyah.key}
          ayah={pickedAyah}
          surah={pickedBlock.surah}
          onListen={() => {
            setPicked(null)
            void recitation.start(pickedAyah.key)
          }}
          onClose={() => setPicked(null)}
        />
      )}
      {choosing && <ReciterSheet reciters={reciters} onChoose={chooseReciter} onClose={() => setChoosing(false)} />}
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
