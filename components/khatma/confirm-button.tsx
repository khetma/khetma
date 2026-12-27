'use client'

import { useTranslations } from 'next-intl'
import { type ComponentProps, useState, useTransition } from 'react'
import { Button } from '@/components/ui/button'
import { FieldError } from '@/components/ui/field'
import { Sheet } from '@/components/ui/sheet'
import { callAction } from '@/lib/call-action'

/** A button for something that can't be undone: it asks first, in a sheet. */
export function ConfirmButton({ label, ariaLabel, title, text, action, onDone, variant, className }: {
  label: string
  ariaLabel?: string
  title: string
  text: string
  /** Resolves to false when it could not be done. */
  action: () => Promise<boolean>
  onDone?: () => void
  className?: string
} & Pick<ComponentProps<typeof Button>, 'variant'>) {
  const app = useTranslations('app')
  const [open, setOpen] = useState(false)
  const [failed, setFailed] = useState(false)
  const [pending, startTransition] = useTransition()
  const run = () => {
    setOpen(false)
    startTransition(async () => {
      const ok = await callAction(action).catch(() => false)
      setFailed(!ok)
      if (ok) onDone?.()
    })
  }
  return (
    <>
      <Button variant={variant} className={className} aria-label={ariaLabel} disabled={pending} aria-busy={pending} onClick={() => setOpen(true)}>{label}</Button>
      <FieldError>{failed && app('error')}</FieldError>
      {open && (
        <Sheet labelledBy="confirm-title" onClose={() => setOpen(false)}>
          <h2 id="confirm-title" className="font-display text-[34px] leading-[50px] text-balance ltr:text-[28px] ltr:leading-10">{title}</h2>
          <p className="pt-1 text-[17px] leading-[29px] text-muted">{text}</p>
          <div className="flex flex-col gap-1.5 pt-6">
            <Button variant="danger" onClick={run}>{label}</Button>
            <Button variant="text" onClick={() => setOpen(false)}>{app('notNow')}</Button>
          </div>
        </Sheet>
      )}
    </>
  )
}
