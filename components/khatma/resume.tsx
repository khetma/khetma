'use client'

import { useLocale, useTranslations } from 'next-intl'
import { useEffect, useState, useTransition } from 'react'
import { peekReaderAction, resumeAction } from '@/app/actions/khatma.actions'
import { Button, ButtonLink } from '@/components/ui/button'
import { FieldError } from '@/components/ui/field'
import { useRouter } from '@/i18n/navigation'
import { callAction } from '@/lib/call-action'
import { digits } from '@/lib/format'
import type { Split } from '@/lib/quran/splits'

type Found = Awaited<ReturnType<typeof peekReaderAction>>

/**
 * Opens a reader's own link. It asks first and says whose claims they are: otherwise a link sent
 * by somebody else could quietly make this browser act as them.
 */
export function Resume({ slug, split }: { slug: string; split: Split }) {
  const t = useTranslations('device')
  const app = useTranslations('app')
  const claim = useTranslations('claim')
  const names = useTranslations('part')
  const locale = useLocale()
  const router = useRouter()
  const [found, setFound] = useState<Found | 'checking' | 'offline'>('checking')
  const [failed, setFailed] = useState(false)
  const [pending, startTransition] = useTransition()

  useEffect(() => {
    let current = true
    const key = window.location.hash.slice(1)
    const look = key ? callAction(() => peekReaderAction(slug, key)).catch(() => 'offline' as const) : Promise.resolve(null)
    void look.then((result) => { if (current) setFound(result) })
    return () => { current = false }
  }, [slug])

  const resume = () => {
    const key = window.location.hash.slice(1)
    setFailed(false)
    startTransition(async () => {
      const ok = await callAction(() => resumeAction(slug, key)).catch(() => false)
      if (!ok || !found || typeof found === 'string') return setFailed(true)
      // Replaces this address, so the key does not stay in the browser's history.
      router.replace(found.parts.length === 1 ? `/k/${slug}/read/${found.parts[0]}` : `/k/${slug}`)
    })
  }

  const heading = 'font-display text-[34px] leading-[50px] text-balance ltr:text-[28px] ltr:leading-10'
  const text = 'text-[17px] leading-[29px] text-balance text-muted'
  if (found === 'checking') return <h1 role="status" className={`text-center ${heading}`}>{t('checking')}</h1>
  const ask = found !== null && found !== 'offline'
  return (
    <div className="flex flex-col gap-2 text-center lg:mx-auto lg:w-[460px]">
      <div role="status" className="flex flex-col gap-2">
        <h1 className={heading}>{ask ? t('askTitle', { name: found.name ?? 'none' }) : found === 'offline' ? app('error') : t('lostTitle')}</h1>
        {ask && (
          <p className={text}>
            {found.parts.length
              ? t('askParts', { parts: found.parts.map((n) => names('name', { kind: split, n: digits(locale, n) })).join(t('separator')) })
              : t('askDone')}
          </p>
        )}
        {found === null && <p className={text}>{t('lost')}</p>}
      </div>
      <div className="flex flex-col gap-1.5 pt-6">
        {ask && <Button onClick={resume} disabled={pending} aria-busy={pending}>{t('confirm')}</Button>}
        {found === 'offline' && <Button onClick={() => window.location.reload()}>{t('retry')}</Button>}
        <FieldError>{failed && app('error')}</FieldError>
        <ButtonLink variant={ask ? 'text' : 'outline'} href={`/k/${slug}`}>{ask ? app('notNow') : claim('backToKhatma')}</ButtonLink>
      </div>
    </div>
  )
}
