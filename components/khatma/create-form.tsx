'use client'

import { useLocale, useTranslations } from 'next-intl'
import { type FormEvent, useRef, useState, useTransition } from 'react'
import { createKhatmaAction } from '@/app/actions/khatma.actions'
import { Button } from '@/components/ui/button'
import { Choices } from '@/components/ui/choices'
import { FieldError, fieldClass, Input } from '@/components/ui/field'
import { PlusIcon } from '@/components/ui/icons'
import { Link, useRouter } from '@/i18n/navigation'
import { callAction } from '@/lib/call-action'
import { getDraftName, setDraftName } from '@/lib/draft-name'
import { counted, digits, longDate } from '@/lib/format'
import { partCount, type Split } from '@/lib/quran/splits'
import { cn } from '@/lib/utils'

const HOLDS = { '24': 1440, '48': 2880, '72': 4320 } as const
const UNITS = { hours: 60, days: 1440, weeks: 10_080 } as const
/** Longest claim the database accepts is 60 days. */
const MAX_HOLD = 86_400

/** Today where the visitor is, as a date field writes it. */
const today = () => new Date().toLocaleDateString('sv-SE')

function Stepper({ text, big, more, less, onMore, onLess }: {
  text: string; big?: boolean; more: string; less: string; onMore: () => void; onLess: () => void
}) {
  const round = 'flex size-[46px] items-center justify-center rounded-full border border-line-strong text-gold transition-opacity hover:opacity-75 active:opacity-50'
  return (
    <div className="flex items-center justify-between">
      <button type="button" aria-label={more} onClick={onMore} className={round}><PlusIcon /></button>
      <span aria-live="polite" className={big ? 'font-display text-[28px] leading-10' : 'text-[17px]'}>{text}</span>
      <button type="button" aria-label={less} onClick={onLess} className={round}><PlusIcon minus /></button>
    </div>
  )
}

export function CreateForm({ canList }: { canList: boolean }) {
  const t = useTranslations('create')
  const app = useTranslations('app')
  const khatma = useTranslations('khatma')
  const locale = useLocale()
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState<{ field: 'name' | 'form'; text: string } | null>(null)

  const [name, setName] = useState(getDraftName)
  const [gender, setGender] = useState<'m' | 'f'>('m')
  // null = the suggested prayer, which follows the chosen gender until somebody edits it.
  const [dua, setDua] = useState<string | null>(null)
  const [split, setSplit] = useState<Split>('juz')
  const [pages, setPages] = useState(5)
  const [hold, setHold] = useState<'24' | '48' | '72' | 'custom'>('48')
  const [unit, setUnit] = useState<keyof typeof UNITS>('days')
  const [amount, setAmount] = useState(2)
  const [listed, setListed] = useState<'no' | 'yes'>('no')
  const [date, setDate] = useState('')
  const nameRef = useRef<HTMLInputElement>(null)

  const maxAmount = Math.floor(MAX_HOLD / UNITS[unit])
  const holdMinutes = hold === 'custom' ? amount * UNITS[unit] : HOLDS[hold]
  const note = {
    juz: t('noteJuz'),
    hizb: t('noteHizb'),
    page: t('notePage'),
    custom: t('noteCustom', counted(locale, partCount('custom', pages))),
  }[split]

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData()
    if (!name.trim()) {
      setError({ field: 'name', text: t('nameMissing') })
      nameRef.current?.focus()
      return
    }
    if (!navigator.cookieEnabled) return setError({ field: 'form', text: app('cookies') })
    setError(null)
    form.set('name', name)
    form.set('gender', gender)
    form.set('dua', dua ?? t('duaDefault', { gender }))
    form.set('split', split)
    form.set('pagesPerPart', String(split === 'custom' ? pages : 1))
    form.set('holdMinutes', String(holdMinutes))
    form.set('targetDate', date)
    form.set('listed', listed)
    startTransition(async () => {
      try {
        const result = await callAction(() => createKhatmaAction(form))
        if (result.ok) {
          setDraftName('')
          router.push(`/k/${result.slug}/share`)
        } else setError({ field: 'form', text: result.error === 'rate_limited' ? app('rateLimited') : app('error') })
      } catch {
        setError({ field: 'form', text: app('error') })
      }
    })
  }

  return (
    <>
    <form onSubmit={submit} noValidate className="mt-10 flex flex-col gap-7 lg:mt-9 lg:gap-9">
      <div>
        <label htmlFor="name" className="text-[15px] text-muted">{t('name')}</label>
        <Input ref={nameRef} id="name" value={name} onChange={(event) => setName(event.target.value)} maxLength={80} autoComplete="off" required className="text-base lg:text-2xl" aria-invalid={error?.field === 'name'} aria-describedby={error?.field === 'name' ? 'name-error' : undefined} />
        <FieldError id="name-error">{error?.field === 'name' && error.text}</FieldError>
      </div>

      <div>
        <label htmlFor="dua" className="text-[15px] text-muted">{t('dua')}</label>
        <textarea
          id="dua"
          rows={2}
          maxLength={300}
          value={dua ?? t('duaDefault', { gender })}
          onChange={(event) => setDua(event.target.value)}
          className={cn(fieldClass, 'h-[84px] resize-none font-display text-[22px] leading-[38px] ltr:text-lg ltr:leading-7')}
        />
      </div>

      <Choices
        label={t('gender')}
        value={gender}
        onChange={setGender}
        options={[{ value: 'm', label: t('genderM') }, { value: 'f', label: t('genderF') }]}
      />

      <div>
        <Choices
          label={t('split')}
          value={split}
          onChange={setSplit}
          options={[
            { value: 'juz', label: t('splitJuz') },
            { value: 'hizb', label: t('splitHizb') },
            { value: 'page', label: t('splitPage') },
            { value: 'custom', label: t('splitCustom') },
          ]}
        />
        {split === 'custom' && (
          <div className="pt-4">
            <Stepper
              text={t('pagesPerReader', counted(locale, pages))}
              more={t('more')}
              less={t('less')}
              onMore={() => setPages(Math.min(40, pages + 1))}
              onLess={() => setPages(Math.max(3, pages - 1))}
            />
          </div>
        )}
        <p className="pt-3 text-[15px] leading-6 text-muted">{note}</p>
      </div>

      <div>
        <Choices
          label={t('hold')}
          value={hold}
          onChange={setHold}
          options={[
            { value: '24', label: t('hold24') },
            { value: '48', label: t('hold48') },
            { value: '72', label: t('hold72') },
            { value: 'custom', label: t('holdCustom') },
          ]}
        />
        {hold === 'custom' && (
          <div className="flex flex-col gap-2.5 pt-4">
            <Stepper
              big
              text={t('holdValue', { unit, ...counted(locale, amount) })}
              more={t('holdMore')}
              less={t('holdLess')}
              onMore={() => setAmount(Math.min(maxAmount, amount + 1))}
              onLess={() => setAmount(Math.max(1, amount - 1))}
            />
            <Choices
              hideLabel
              columns={3}
              label={t('holdCustom')}
              value={unit}
              onChange={(next) => {
                setUnit(next)
                setAmount(Math.min(amount, Math.floor(MAX_HOLD / UNITS[next])))
              }}
              options={[
                { value: 'hours', label: t('unitHours') },
                { value: 'days', label: t('unitDays') },
                { value: 'weeks', label: t('unitWeeks') },
              ]}
            />
          </div>
        )}
      </div>

      <div className="relative">
        <label htmlFor="date" className="text-[15px] text-gold">{t('date')}</label>
        <div className={cn(fieldClass, 'relative flex h-[46px] items-center text-lg has-focus-visible:outline-2 has-focus-visible:outline-gold')}>
          <span className={date ? undefined : 'text-muted'}>{date ? longDate(locale, date) : t('dateEmpty')}</span>
          <input
            id="date"
            type="date"
            min={today()}
            value={date}
            suppressHydrationWarning
            onChange={(event) => setDate(event.target.value)}
            onClick={(event) => {
              try { event.currentTarget.showPicker() } catch { /* the browser opens it by itself */ }
            }}
            className="absolute inset-0 size-full cursor-pointer opacity-0"
          />
        </div>
      </div>

      {canList && (
        <div>
          <Choices label={t('listed')} value={listed} onChange={setListed} options={[{ value: 'no', label: t('listedNo') }, { value: 'yes', label: t('listedYes') }]} />
          <p className="pt-3 text-[15px] leading-6 text-muted">{listed === 'yes' ? t('listedYesText') : t('listedNoText')}</p>
        </div>
      )}

      <div className="pt-2">
        <Button type="submit" arrow disabled={pending} aria-busy={pending} className="w-full">{t('submit')}</Button>
        <FieldError>{error?.field === 'form' && error.text}</FieldError>
        {/* In a new tab, so what is already written here stays. */}
        <Link href="/privacy" target="_blank" className="tap mx-auto mt-4 block w-fit text-[15px] text-muted underline decoration-dotted underline-offset-4 hover:text-gold">{t('privacy')}</Link>
      </div>
    </form>
    {/* Wide screens: the khatma page taking shape as the form is filled. */}
    <div aria-hidden="true" className="fixed inset-y-0 end-0 hidden w-[42vw] flex-col items-center justify-end gap-2 overflow-hidden border-s border-line px-10 pb-[9vh] text-center lg:flex">
      <div className="veil-arch absolute inset-0 -z-10 bg-(image:--img-home) bg-cover bg-center after:absolute after:inset-0" />
      <span className="font-display text-[28px] leading-10 text-gold ltr:text-2xl">{khatma('for')}</span>
      <span className={cn('max-w-full font-display text-balance break-words', name.length > 26 ? 'text-4xl leading-[54px]' : 'text-[clamp(38px,4vw,60px)] leading-[1.4]', !name.trim() && 'text-muted')}>
        {name.trim() || t('name')}
      </span>
      <span className="max-w-[460px] font-display text-[25px] leading-10 text-balance text-soft ltr:text-xl ltr:leading-8">{dua ?? t('duaDefault', { gender })}</span>
    </div>
    </>
  )
}
