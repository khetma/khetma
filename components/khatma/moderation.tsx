'use client'

import { useLocale, useTranslations } from 'next-intl'
import { type FormEvent, useState, useTransition } from 'react'
import { lookUpAction, removePageAction, removeReportedNameAction } from '@/app/actions/account.actions'
import { Button } from '@/components/ui/button'
import { FieldError, Input } from '@/components/ui/field'
import { UserText } from '@/components/ui/user-text'
import { Link, useRouter } from '@/i18n/navigation'
import { callAction } from '@/lib/call-action'
import { counted } from '@/lib/format'
import { ConfirmButton } from './confirm-button'

type Found = NonNullable<Awaited<ReturnType<typeof lookUpAction>>>

/** For a report: paste its link, see what is on that page, then erase the page or one name. */
export function Moderation() {
  const t = useTranslations('admin')
  const app = useTranslations('app')
  const locale = useLocale()
  const router = useRouter()
  const [link, setLink] = useState('')
  const [found, setFound] = useState<Found | null>(null)
  const [note, setNote] = useState<'notFound' | 'failed' | 'removed' | null>(null)
  const [pending, startTransition] = useTransition()
  const look = async (after: typeof note = null) => {
    try {
      const page = await callAction(() => lookUpAction(link))
      setFound(page)
      setNote(page ? after : 'notFound')
    } catch {
      setNote('failed')
    }
  }
  const submit = (event: FormEvent) => {
    event.preventDefault()
    startTransition(() => look())
  }
  const page = found && { kind: found.kind, slug: found.slug }
  return (
    <div className="flex flex-col gap-6">
      <form onSubmit={submit} noValidate className="flex max-w-[680px] flex-col gap-1">
        <label htmlFor="reported" className="text-[15px] text-muted">{t('removeLink')}</label>
        <div className="flex items-end gap-3">
          <Input id="reported" value={link} autoComplete="off" inputMode="url" onChange={(event) => { setLink(event.target.value); setFound(null); setNote(null) }} />
          <Button type="submit" variant="outline" className="min-h-11 shrink-0 px-6 text-base" disabled={pending || !link.trim()} aria-busy={pending}>{t('removeLook')}</Button>
        </div>
        <FieldError>{note === 'notFound' ? t('removeNotFound') : note === 'failed' && app('error')}</FieldError>
        <p role="status" className="text-[15px] leading-6 text-gold">{note === 'removed' && t('removeDone')}</p>
      </form>
      {found && page && (
        <div className="flex max-w-[680px] flex-col gap-5 border-t border-dotted border-gold pt-5">
          <div className="flex flex-col gap-1">
            <h3 className="font-display text-2xl leading-9 break-words"><UserText>{found.name}</UserText></h3>
            {found.dua && <p className="text-[17px] leading-7 break-words text-soft"><UserText>{found.dua}</UserText></p>}
            <p className="text-[15px] leading-6 text-muted">{t(found.kind === 'm' ? 'removeMemorial' : 'removeKhatma', counted(locale, found.khatmas.length))}</p>
            <Link href={found.kind === 'm' ? `/m/${found.slug}` : `/k/${found.slug}`} target="_blank" className="flex min-h-11 items-center self-start text-[15px] text-gold">{t('open')}</Link>
          </div>
          {found.names.length > 0 && (
            <div>
              <h4 className="text-[17px] leading-7">{t('removeNames')}</h4>
              <ul>
                {found.names.map((name) => (
                  <li key={name} className="flex items-center justify-between gap-3 border-t border-dotted border-line py-1.5">
                    <span className="min-w-0 truncate text-lg"><UserText>{name}</UserText></span>
                    <ConfirmButton
                      variant="text"
                      className="px-2 text-[15px] text-muted"
                      label={t('removeName')}
                      ariaLabel={t('removeNameLabel', { name })}
                      title={t('removeNameConfirm', { name })}
                      text={t('removeNameText')}
                      action={() => removeReportedNameAction(page, name)}
                      onDone={() => { void look('removed'); router.refresh() }}
                    />
                  </li>
                ))}
              </ul>
            </div>
          )}
          <ConfirmButton
            variant="danger"
            className="self-start px-8"
            label={t('removePage')}
            title={t('removePageConfirm', { name: found.name })}
            text={found.whole ? t('removeWholeText', counted(locale, found.khatmas.length)) : t('removeOneText')}
            action={() => removePageAction(page)}
            onDone={() => { setFound(null); setLink(''); setNote('removed'); router.refresh() }}
          />
        </div>
      )}
    </div>
  )
}
