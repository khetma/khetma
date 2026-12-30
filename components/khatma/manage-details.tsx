'use client'

import { useTranslations } from 'next-intl'
import { type FormEvent, useState, useTransition } from 'react'
import { deleteKhatmaAction, removeNameAction, updateDetailsAction } from '@/app/actions/khatma.actions'
import { Button } from '@/components/ui/button'
import { Choices } from '@/components/ui/choices'
import { FieldError, fieldClass, Input } from '@/components/ui/field'
import { UserText } from '@/components/ui/user-text'
import { useRouter } from '@/i18n/navigation'
import { cleanText } from '@/lib/clean-text'
import { callAction } from '@/lib/call-action'
import { cn } from '@/lib/utils'
import { ConfirmButton } from './confirm-button'

export function EditDetails({ slug, ...saved }: { slug: string; name: string; gender: 'm' | 'f'; dua: string }) {
  const t = useTranslations('manage')
  const create = useTranslations('create')
  const app = useTranslations('app')
  const [name, setName] = useState(saved.name)
  const [gender, setGender] = useState(saved.gender)
  const [dua, setDua] = useState(saved.dua)
  const [result, setResult] = useState<'saved' | 'failed' | 'empty' | null>(null)
  const [pending, startTransition] = useTransition()
  const changed = name !== saved.name || gender !== saved.gender || dua !== saved.dua
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!name.trim()) return setResult('empty')
    setResult(null)
    startTransition(async () => {
      const clean = { name: cleanText(name), gender, dua: cleanText(dua) }
      const ok = await callAction(() => updateDetailsAction(slug, clean)).catch(() => false)
      if (ok) {
        setName(clean.name)
        setDua(clean.dua)
      }
      setResult(ok ? 'saved' : 'failed')
    })
  }
  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-6 pt-3">
      <div>
        <label htmlFor="name" className="text-[15px] text-muted">{create('name')}</label>
        <Input id="name" value={name} maxLength={80} autoComplete="off" required aria-invalid={result === 'empty'} aria-describedby={result === 'empty' ? 'name-error' : undefined} onChange={(event) => setName(event.target.value)} />
        <FieldError id="name-error">{result === 'empty' && create('nameMissing')}</FieldError>
      </div>
      <Choices
        label={create('gender')}
        value={gender}
        onChange={setGender}
        options={[{ value: 'm', label: create('genderM') }, { value: 'f', label: create('genderF') }]}
      />
      <div>
        <label htmlFor="dua" className="text-[15px] text-muted">{create('dua')}</label>
        <textarea id="dua" rows={2} maxLength={300} value={dua} onChange={(event) => setDua(event.target.value)} className={cn(fieldClass, 'h-[84px] resize-none font-display text-[22px] leading-[38px] ltr:text-lg ltr:leading-7')} />
      </div>
      <div>
        <Button type="submit" variant="outline" disabled={pending || !changed} aria-busy={pending} className="w-full lg:w-auto lg:px-12">{t('detailsSave')}</Button>
        <p role="status" className="min-h-8 pt-2 text-[15px] leading-6 text-gold">{result === 'saved' && !changed && t('detailsSaved')}</p>
        <FieldError>{result === 'failed' && app('error')}</FieldError>
      </div>
    </form>
  )
}

export function NameRow({ slug, name }: { slug: string; name: string }) {
  const t = useTranslations('manage')
  return (
    <li className="flex items-center justify-between gap-3 border-t border-dotted border-line py-1.5">
      <span dir="auto" className="min-w-0 truncate text-lg"><UserText>{name}</UserText></span>
      <ConfirmButton
        variant="text"
        className="px-2 text-[15px] text-muted"
        label={t('nameRemove')}
        ariaLabel={t('nameRemoveLabel', { name })}
        title={t('nameConfirm', { name })}
        text={t('nameConfirmText')}
        action={() => removeNameAction(slug, name)}
      />
    </li>
  )
}

export function DeleteKhatma({ slug }: { slug: string }) {
  const t = useTranslations('manage')
  const router = useRouter()
  return (
    <ConfirmButton
      variant="danger"
      label={t('delete')}
      title={t('deleteConfirm')}
      text={t('deleteConfirmText')}
      action={() => deleteKhatmaAction(slug)}
      onDone={() => router.replace('/')}
    />
  )
}
