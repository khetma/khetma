'use client'

import { useLocale, useTranslations } from 'next-intl'
import { type ReactNode, useEffect, useRef, useState } from 'react'
import { Button, ButtonLink } from '@/components/ui/button'
import { UserText } from '@/components/ui/user-text'
import { CheckIcon } from '@/components/ui/icons'
import { Link, useRouter } from '@/i18n/navigation'
import { digits, duration } from '@/lib/format'
import type { Locale } from '@/i18n/routing'
import type { Split } from '@/lib/quran/splits'
import { forgetFinished, justFinished } from '@/lib/just-finished'
import { cn } from '@/lib/utils'
import { ClaimSheet } from './claim-sheet'
import { ProgressBar } from './progress-bar'

export type BoardPart = {
  n: number
  status: 'open' | 'claimed' | 'done'
  reader: string | null
  minutesLeft: number | null
  mine: boolean
  about?: { from: string; to: string; pages: number }
}

/** With this little time left, opening your own part first offers to extend or release it. */
const ENDING_SOON_MINUTES = 6 * 60
const CHECK_MS = 30_000
/** The hours left on each part move without anybody doing anything, so reload now and then anyway. */
const RELOAD_MS = 10 * 60_000

type Props = {
  slug: string
  /** Fingerprint of what is shown, to notice when it is out of date. */
  version: string
  name: string
  dua: string
  split: Split
  holdMinutes: number
  closed: boolean
  counts: { total: number; done: number; reading: number; open: number }
  parts: BoardPart[]
  savedName: string
  /** On the public page, where strangers can find it. */
  listed: boolean
  /** Instead of the claim button, when every part is taken. */
  full?: ReactNode
  /** Shown under the parts. */
  children?: ReactNode
}

export function KhatmaBoard({ slug, version, name, dua, split, holdMinutes, closed, counts, parts, savedName, listed, full, children }: Props) {
  const t = useTranslations('khatma')
  const app = useTranslations('app')
  const time = useTranslations('time')
  const names = useTranslations('part')
  const locale = useLocale()
  const router = useRouter()
  const [picked, setPicked] = useState<number | null>(null)

  // Other people claim parts while this page is open. Asking whether anything changed is far
  // lighter than reloading the board, for the phone and for the server.
  useEffect(() => {
    if (closed) return
    let loaded = Date.now()
    let checked = loaded
    const check = async () => {
      if (document.visibilityState !== 'visible' || Date.now() - checked < CHECK_MS - 1000) return
      checked = Date.now()
      if (checked - loaded >= RELOAD_MS) {
        loaded = checked
        return router.refresh()
      }
      try {
        const response = await fetch(`/api/khatma/${slug}/version`)
        // 404: the organizer deleted it, and a reload says so.
        if (response.status === 404 || (response.ok && ((await response.json()) as { version: string }).version !== version)) router.refresh()
      } catch {
        // Offline: the next check tries again.
      }
    }
    const timer = setInterval(check, CHECK_MS)
    document.addEventListener('visibilitychange', check)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', check)
    }
  }, [closed, router, slug, version])

  const [finished] = useState(() => justFinished(slug))
  const finishedRef = useRef<HTMLParagraphElement>(null)
  useEffect(() => {
    finishedRef.current?.focus({ preventScroll: true })
    forgetFinished()
  }, [])

  const num = (value: number) => digits(locale, value)
  const ownHref = (part: BoardPart) =>
    `/k/${slug}/${part.status === 'claimed' && (part.minutesLeft ?? 0) <= ENDING_SOON_MINUTES ? 'hold' : 'read'}/${part.n}`
  // An open part that is still theirs ran out of time, but they can finish it until somebody takes it.
  const own = parts.find((part) => part.mine && part.status === 'claimed') ?? parts.find((part) => part.mine && part.status === 'open')
  const firstOpen = parts.find((part) => part.status === 'open')
  const long = name.length > 26

  const actions = (className: string) => (
    <div className={cn('gap-2.5 md:gap-3', className)}>
      {!closed && own && <ButtonLink href={ownHref(own)} className="flex-1">{t('continue')}</ButtonLink>}
      {!closed && !own && firstOpen && (
        <Button className="flex-1" onClick={() => setPicked(firstOpen.n)}>{t('claim', { kind: split })}</Button>
      )}
      {!closed && !own && !firstOpen && full}
      {!closed && (
        <ButtonLink variant="outline" href={`/k/${slug}/share`} className={cn('md:px-[34px]', !own && !firstOpen && !full && 'flex-1')}>
          {app('share')}
        </ButtonLink>
      )}
    </div>
  )

  return (
    <div className="relative flex flex-1 flex-col">
      <div className="flex flex-col gap-6 shell pt-[168px] md:gap-10 md:pt-[300px] md:pb-16">
        <div className="flex flex-col gap-6 md:flex-row md:flex-wrap md:items-end md:justify-between md:gap-x-16 md:gap-y-7">
          <div className="flex flex-col items-center gap-1.5 text-center md:items-start md:gap-0 md:text-start">
            <h1
              className={cn(
                'font-display text-balance md:text-[clamp(38px,5vw,72px)] md:leading-[1.4]',
                long ? 'text-[30px] leading-[44px] ltr:text-2xl ltr:leading-9' : 'text-[42px] leading-[59px] ltr:text-[28px] ltr:leading-[39px]',
              )}
            >
              {/* One sentence with the name, on its own line. */}
              <span className="block text-[0.56em] leading-[1.5] text-gold">{t('for')} </span>
              <UserText>{name}</UserText>
            </h1>
            <p className="max-w-[330px] font-display text-[22px] leading-9 text-balance text-soft md:max-w-xl md:text-[27px] md:leading-[44px] ltr:text-lg ltr:leading-7 md:ltr:text-2xl md:ltr:leading-9">
              <UserText>{dua}</UserText>
            </p>
          </div>
          <div className="flex flex-col gap-3.5 md:w-[460px] md:max-w-full md:gap-4">
            {finished !== null && <p ref={finishedRef} tabIndex={-1} className="text-center font-display text-[22px] leading-9 text-gold outline-none md:text-start">{t('finishedPart', { part: names('name', { kind: split, n: num(finished) }) })}</p>}
            <p className="text-center text-[17px] leading-[26px] md:text-start md:text-xl md:leading-[30px]">
              {closed
                ? t('closed')
                : t('status', { doneCount: counts.done, readingCount: counts.reading, openCount: counts.open, done: num(counts.done), total: num(counts.total), reading: num(counts.reading), open: num(counts.open) })}
            </p>
            <ProgressBar counts={counts} />
            {actions('hidden pt-1.5 md:flex')}
          </div>
        </div>
        <ul className="grid grid-cols-5 border-s border-t border-line md:grid-cols-10">
          {parts.map((part) => (
            <li key={part.n} className="flex">
              <Tile part={part} split={split} closed={closed} href={ownHref(part)} onPick={() => setPicked(part.n)} texts={{ t, time, names }} locale={locale} />
            </li>
          ))}
        </ul>
        {children}
      </div>
      {actions('sticky bottom-0 mt-auto flex bg-linear-to-t from-bg from-70% to-transparent px-[18px] pt-[22px] pb-[26px] md:hidden')}
      {picked !== null && (
        <ClaimSheet
          slug={slug}
          split={split}
          holdMinutes={holdMinutes}
          first={picked}
          parts={parts}
          savedName={savedName}
          listed={listed}
          onClose={() => setPicked(null)}
        />
      )}
    </div>
  )
}

type Texts = {
  t: ReturnType<typeof useTranslations<'khatma'>>
  time: ReturnType<typeof useTranslations<'time'>>
  names: ReturnType<typeof useTranslations<'part'>>
}

/** There can be 604 of these, so the texts are looked up once by the board and handed down. */
function Tile({ part, split, closed, href, onPick, texts: { t, time, names }, locale }: {
  part: BoardPart; split: Split; closed: boolean; href: string; onPick: () => void; texts: Texts; locale: Locale
}) {
  const box = 'flex min-h-[86px] w-full min-w-0 flex-col items-center justify-between border-e border-b border-line px-0.5 py-[9px] text-center md:min-h-[130px]'
  const small = 'w-full text-sm leading-[18px] md:text-base md:leading-5'
  const number = (className?: string) => (
    <span className={cn('font-display text-[27px] leading-[31px] md:text-[40px] md:leading-[44px]', className)}>{digits(locale, part.n)}</span>
  )

  if (part.status === 'open') {
    if (closed) return <div className={cn(box, 'text-muted')}>{number()}</div>
    return (
      <button type="button" onClick={onPick} aria-label={`${names('name', { kind: split, n: digits(locale, part.n) })} ${t('open')}`} className={cn(box, 'bg-fill text-on-fill transition-opacity hover:opacity-85 active:opacity-70')}>
        {number()}
        <span className={cn(small, 'font-medium')}>{t('open')}</span>
      </button>
    )
  }
  if (part.status === 'done') {
    return (
      <div className={cn(box, 'bg-tile text-muted')}>
        {number()}
        <span className={small}>
          <span dir="auto" className="block truncate text-fg">{part.reader && <UserText>{part.reader}</UserText>} </span>
          <span className="flex items-center justify-center gap-1.5 text-gold"><CheckIcon />{t('done')}</span>
        </span>
      </div>
    )
  }
  // The same green as "being read" in the progress bar.
  const claimed = cn(box, 'bg-reading text-on-reading')
  const content = (
    <>
      {number()}
      <span className={small}>
        <span dir="auto" className="block truncate">{part.reader && <UserText>{part.reader}</UserText>} </span>
        <span>{time('left', duration(locale, part.minutesLeft ?? 0))}</span>
      </span>
    </>
  )
  return part.mine && !closed ? <Link href={href} className={cn(claimed, 'transition-opacity hover:opacity-85 active:opacity-70')}>{content}</Link> : <div className={claimed}>{content}</div>
}
