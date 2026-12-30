'use client'

import { useLocale, useTranslations } from 'next-intl'
import { type FormEvent, useRef, useState, useTransition } from 'react'
import { claimAction } from '@/app/actions/khatma.actions'
import { Button } from '@/components/ui/button'
import { FieldError, Input } from '@/components/ui/field'
import { Sheet } from '@/components/ui/sheet'
import { useRouter } from '@/i18n/navigation'
import { callAction } from '@/lib/call-action'
import { counted, digits, duration } from '@/lib/format'
import type { Split } from '@/lib/quran/splits'
import { cn } from '@/lib/utils'
import type { BoardPart } from './khatma-board'

/** Open parts offered next to the chosen one. */
const OFFERED = 4

type Props = {
  slug: string
  split: Split
  holdMinutes: number
  first: number
  parts: BoardPart[]
  /** Open parts that are not in `parts`. */
  moreOpen?: number
  savedName: string
  listed: boolean
  onClose: () => void
}

export function ClaimSheet({ slug, split, holdMinutes, first, parts, moreOpen = 0, savedName, listed, onClose }: Props) {
  const t = useTranslations('claim')
  const app = useTranslations('app')
  const names = useTranslations('part')
  const time = useTranslations('time')
  const locale = useLocale()
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [name, setName] = useState(savedName)
  const [extra, setExtra] = useState<number[]>([])
  const [error, setError] = useState<{ field: 'name' | 'form'; text: string } | null>(null)
  // Set when somebody else got there first: who has it, and what to take instead.
  const [taken, setTaken] = useState<{ parts: number[]; reader: string | null; instead: number | null } | null>(null)
  const nameRef = useRef<HTMLInputElement>(null)

  const partName = (n: number) => names('name', { kind: split, n: digits(locale, n) })
  const open = parts.filter((part) => part.status === 'open' && !taken?.parts.includes(part.n))
  const chosen = parts.find((part) => part.n === first)
  const others = open.filter((part) => part.n !== first)
  // Nearest open parts, in mushaf order.
  const offered = (taken ? open : [...others].sort((a, b) => Math.abs(a.n - first) - Math.abs(b.n - first)))
    .slice(0, OFFERED)
    .sort((a, b) => a.n - b.n)
  const instead = taken && (open.some((part) => part.n === taken.instead) ? taken.instead : (offered[0]?.n ?? null))
  const wanted = taken ? (instead === null ? [] : [instead]) : [first, ...extra]

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!name.trim()) {
      setError({ field: 'name', text: t('nameMissing') })
      nameRef.current?.focus()
      return
    }
    if (!navigator.cookieEnabled) return setError({ field: 'form', text: app('cookies') })
    setError(null)
    startTransition(async () => {
      try {
        const result = await callAction(() => claimAction({ slug, parts: wanted, name }))
        if (result.ok) {
          router.push(`/k/${slug}/read/${Math.min(...wanted)}`)
        } else if ('error' in result) {
          setError({ field: 'form', text: result.error === 'rate_limited' ? app('rateLimited') : app('error') })
        } else if (result.reason === 'taken') {
          const lost = result.taken.map((part) => part.n)
          setTaken({
            parts: [...(taken?.parts ?? []), ...lost],
            reader: result.taken.at(-1)?.reader ?? null,
            instead: wanted.find((n) => !lost.includes(n)) ?? null,
          })
          router.refresh()
        } else {
          setError({ field: 'form', text: result.reason === 'too_many' ? t('tooMany') : t('ended') })
        }
      } catch {
        setError({ field: 'form', text: app('error') })
      }
    })
  }

  const chips = offered.length > 0 && (
    <div className="flex gap-2">
      {offered.map(({ n }) => {
        const on = taken ? instead === n : extra.includes(n)
        return (
          <button
            key={n}
            type="button"
            aria-pressed={on}
            aria-label={partName(n)}
            onClick={() =>
              taken ? setTaken({ ...taken, instead: n }) : setExtra((now) => (now.includes(n) ? now.filter((x) => x !== n) : [...now, n]))
            }
            className={cn(
              'h-14 flex-1 rounded-[2px] border font-display text-[26px] leading-none transition-opacity active:opacity-70',
              on ? 'border-fill bg-fill text-on-fill' : 'border-line-strong text-fg',
            )}
          >
            {digits(locale, n)}
          </button>
        )
      })}
    </div>
  )

  const about = chosen?.about
  return (
    <Sheet labelledBy="claim-title" onClose={onClose}>
      <form onSubmit={submit} noValidate className="flex flex-col gap-6">
        {taken ? (
          <div className="flex flex-col gap-1.5" role="status">
            <h2 id="claim-title" className="font-display text-[34px] leading-[50px] ltr:text-[28px] ltr:leading-10">
              {t('takenTitle', { kind: split, part: partName(taken.parts.at(-1)!) })}
            </h2>
            <p className="text-[17px] leading-[29px] text-muted">
              {taken.reader && `${t('takenBy', { name: taken.reader })} `}
              {open.length ? t('stillOpen', { available: names('available', { kind: split, ...counted(locale, open.length + moreOpen) }) }) : t('noneOpen')}
            </p>
          </div>
        ) : (
          <>
            <div>
              <h2 id="claim-title" className="font-display text-[38px] leading-[54px]">{partName(first)}</h2>
              {about && (
                <p className="text-base leading-[26px] text-muted">
                  {names('surahRange', {
                    same: about.from === about.to ? 'yes' : 'no',
                    from: about.from,
                    to: about.to,
                    pages: names('pages', counted(locale, about.pages)),
                  })}
                </p>
              )}
            </div>
            <div className="flex flex-col gap-0.5">
              <label htmlFor="reader" className="text-[15px] text-muted">{t('name')}</label>
              <Input ref={nameRef} id="reader" value={name} maxLength={40} autoComplete="given-name" aria-invalid={error?.field === 'name'} aria-describedby={error?.field === 'name' ? 'reader-once reader-error' : 'reader-once'} onChange={(event) => setName(event.target.value)} />
              <span id="reader-once" className="pt-1.5 text-sm leading-[22px] text-muted">{t('once')}{listed && <span className="block text-fg">{t('publicNote')}</span>}</span>
              <FieldError id="reader-error">{error?.field === 'name' && error.text}</FieldError>
            </div>
          </>
        )}
        {taken ? chips : chips && (
          <div role="group" aria-labelledby="more-parts" className="flex flex-col gap-3">
            <span id="more-parts" className="text-[15px] leading-6 text-muted">{t('more', { kind: split })}</span>
            {chips}
          </div>
        )}
        <div className="flex flex-col gap-1.5">
          {wanted.length > 0 && (
            <Button type="submit" disabled={pending} aria-busy={pending}>
              {taken
                ? t('instead', { kind: split, part: partName(wanted[0]!) })
                : wanted.length === 1
                  ? t('submit', { part: partName(first) })
                  : names('claimMany', { kind: split, ...counted(locale, wanted.length) })}
            </Button>
          )}
          <FieldError>{error?.field === 'form' && error.text}</FieldError>
          {!taken && (
            <span className="pt-1 text-center text-[15px] leading-6 text-muted">
              {t('held', { kind: split, time: time('within', duration(locale, holdMinutes)) })}
            </span>
          )}
          <Button variant="text" onClick={onClose}>{taken ? t('backToKhatma') : app('notNow')}</Button>
        </div>
      </form>
    </Sheet>
  )
}
