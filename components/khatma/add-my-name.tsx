'use client'

import { useTranslations } from 'next-intl'
import { type FormEvent, useState, useTransition } from 'react'
import { addNameAction } from '@/app/actions/khatma.actions'
import { Button } from '@/components/ui/button'
import { FieldError, Input } from '@/components/ui/field'
import { Sheet } from '@/components/ui/sheet'
import { callAction } from '@/lib/call-action'

/** For a reader whose parts carry no name, because they took it off. */
export function AddMyName({ slug, savedName, listed }: { slug: string; savedName: string; listed: boolean }) {
  const t = useTranslations('footer')
  const claim = useTranslations('claim')
  const app = useTranslations('app')
  const [open, setOpen] = useState(false)
  const [name, setName] = useState(savedName)
  const [error, setError] = useState<'empty' | 'failed' | null>(null)
  const [pending, startTransition] = useTransition()
  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!name.trim()) return setError('empty')
    setError(null)
    startTransition(async () => {
      const ok = await callAction(() => addNameAction(slug, name)).catch(() => false)
      if (ok) setOpen(false)
      else setError('failed')
    })
  }
  return (
    <>
      <Button variant="text" className="px-3 text-[15px] font-normal text-muted underline decoration-dotted underline-offset-4" onClick={() => setOpen(true)}>{t('addName')}</Button>
      {open && (
        <Sheet labelledBy="add-name-title" onClose={() => setOpen(false)}>
          <form onSubmit={submit} noValidate>
            <h2 id="add-name-title" className="font-display text-[34px] leading-[50px] text-balance ltr:text-[28px] ltr:leading-10">{t('addNameTitle')}</h2>
            <p className="pt-1 pb-6 text-[17px] leading-[29px] text-muted">{t('addNameText')}{listed && <span className="block text-fg">{claim('publicNote')}</span>}</p>
            <label htmlFor="own-name" className="text-[15px] text-muted">{claim('name')}</label>
            <Input id="own-name" value={name} maxLength={40} autoComplete="given-name" aria-invalid={error === 'empty'} aria-describedby={error ? 'own-name-error' : undefined} onChange={(event) => setName(event.target.value)} />
            <FieldError id="own-name-error">{error && (error === 'empty' ? claim('nameMissing') : app('error'))}</FieldError>
            <div className="flex flex-col gap-1.5 pt-6">
              <Button type="submit" disabled={pending} aria-busy={pending}>{t('addName')}</Button>
              <Button variant="text" onClick={() => setOpen(false)}>{app('notNow')}</Button>
            </div>
          </form>
        </Sheet>
      )}
    </>
  )
}
