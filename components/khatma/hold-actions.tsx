'use client'

import { useTranslations } from 'next-intl'
import { useState, useTransition } from 'react'
import { changeClaimAction } from '@/app/actions/khatma.actions'
import { Button } from '@/components/ui/button'
import { FieldError } from '@/components/ui/field'
import { useRouter } from '@/i18n/navigation'
import { callAction } from '@/lib/call-action'

export function HoldActions({ slug, n, extendLabel, releaseLabel }: {
  slug: string; n: number; extendLabel: string | null; releaseLabel: string
}) {
  const t = useTranslations('app')
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [failed, setFailed] = useState(false)
  const run = (change: 'extend' | 'release') =>
    startTransition(async () => {
      const ok = await callAction(() => changeClaimAction(slug, n, change, 'reader')).catch(() => false)
      setFailed(!ok)
      if (ok) router.push(`/k/${slug}`)
    })
  return (
    <>
      {extendLabel && <Button variant="outline" disabled={pending} onClick={() => run('extend')}>{extendLabel}</Button>}
      <Button variant="text" disabled={pending} onClick={() => run('release')}>{releaseLabel}</Button>
      <FieldError>{failed && t('error')}</FieldError>
    </>
  )
}
