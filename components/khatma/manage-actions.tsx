'use client'

import { useTranslations } from 'next-intl'
import { useEffect, useState, useTransition } from 'react'
import { changeClaimAction, closeAction, unlockAction } from '@/app/actions/khatma.actions'
import { FieldError } from '@/components/ui/field'
import { useRouter } from '@/i18n/navigation'
import { callAction } from '@/lib/call-action'
import { ConfirmButton } from './confirm-button'

export function ManageRow({ slug, n, number, part, reader, left }: {
  slug: string; n: number; number: string; part: string; reader: string; left: string
}) {
  const t = useTranslations('manage')
  const app = useTranslations('app')
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [failed, setFailed] = useState(false)
  const run = (change: 'extend' | 'release') =>
    startTransition(async () => {
      setFailed(!(await callAction(() => changeClaimAction(slug, n, change, 'organizer')).catch(() => false)))
      router.refresh()
    })
  return (
    <li className="border-t border-dotted border-line py-[13px]">
      <div className="flex items-center gap-3">
        <span className="w-10 text-center font-display text-[31px] leading-10 text-gold">{number}</span>
        <span className="min-w-0 flex-1 text-lg leading-[26px]">
          <span dir="auto" className="block truncate">{reader}</span>
          <span className="block text-[15px] text-muted">{left}</span>
        </span>
        <button type="button" disabled={pending} aria-label={t('extendLabel', { part })} onClick={() => run('extend')} className="h-11 rounded-full border border-line-strong px-[18px] text-[15px] font-medium disabled:opacity-50">
          {t('extend')}
        </button>
        <button type="button" disabled={pending} aria-label={t('releaseLabel', { part })} onClick={() => run('release')} className="h-11 min-w-11 px-1.5 text-[15px] font-medium text-muted disabled:opacity-50">
          {t('release')}
        </button>
      </div>
      <FieldError>{failed && app('error')}</FieldError>
    </li>
  )
}

export function CloseKhatma({ slug }: { slug: string }) {
  const t = useTranslations('manage')
  return <ConfirmButton variant="outline" label={t('close')} title={t('closeConfirm')} text={t('closeConfirmText')} action={() => closeAction(slug)} />
}

/** The private link was opened where the page already works: its key should not stay in the address bar. */
export function HideKey() {
  useEffect(() => {
    if (window.location.hash) window.history.replaceState(window.history.state, '', window.location.pathname)
  }, [])
  return null
}

/** Opens the page from a private manage link: trades the key after # for a cookie, then hides it. */
export function Unlock({ slug }: { slug: string }) {
  const t = useTranslations('manage')
  const router = useRouter()
  const [checking, setChecking] = useState(true)
  useEffect(() => {
    let current = true
    const key = window.location.hash.slice(1)
    const check = key ? callAction(() => unlockAction(slug, key)).catch(() => false) : Promise.resolve(false)
    void check.then((ok) => {
      if (!current) return
      if (key) window.history.replaceState(null, '', window.location.pathname)
      if (ok) router.refresh()
      else setChecking(false)
    })
    return () => { current = false }
  }, [slug, router])
  return (
    <div role="status" className="flex flex-col gap-2 text-center">
      <h1 className="font-display text-[34px] leading-[50px] text-balance ltr:text-[28px] ltr:leading-10">{checking ? t('unlocking') : t('locked')}</h1>
      {!checking && <p className="text-[17px] leading-[29px] text-balance text-muted">{t('lockedText')}</p>}
    </div>
  )
}
