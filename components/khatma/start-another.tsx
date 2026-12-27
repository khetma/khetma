'use client'

import { useTranslations } from 'next-intl'
import { useState, useTransition } from 'react'
import { startAnotherAction } from '@/app/actions/khatma.actions'
import { Button, ButtonLink } from '@/components/ui/button'
import { FieldError } from '@/components/ui/field'
import { useRouter } from '@/i18n/navigation'
import { callAction } from '@/lib/call-action'

/** Starts the next khatma for the same person, or opens the one already running. */
export function StartAnother({ memorialSlug, activeSlug, label, className }: {
  memorialSlug: string; activeSlug: string | null; label: string; className?: string
}) {
  const t = useTranslations()
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  if (activeSlug) return <ButtonLink href={`/k/${activeSlug}`} arrow className={className}>{t('done.openActive')}</ButtonLink>
  return (
    <div className={className}>
      <Button
        arrow
        className="w-full"
        disabled={pending}
        aria-busy={pending}
        onClick={() =>
          startTransition(async () => {
            const result = await callAction(() => startAnotherAction(memorialSlug)).catch(() => null)
            if (result?.ok) return router.push(`/k/${result.slug}/share`)
            setError(result?.error === 'rate_limited' ? t('app.rateLimited') : t('app.error'))
            // Somebody else may have just started one: show it.
            router.refresh()
          })
        }
      >
        {label}
      </Button>
      <FieldError>{error}</FieldError>
    </div>
  )
}
