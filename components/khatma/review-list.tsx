'use client'

import { useLocale, useTranslations } from 'next-intl'
import { useState, useTransition } from 'react'
import { reviewAction } from '@/app/actions/account.actions'
import { Button } from '@/components/ui/button'
import { FieldError } from '@/components/ui/field'
import { Link, useRouter } from '@/i18n/navigation'
import { callAction } from '@/lib/call-action'
import { counted } from '@/lib/format'

type Item = { slug: string; rev: number; name: string; dua: string; readers: string[] }

/** Tick some or all, then answer them together. */
export function ReviewList({ items, waiting }: { items: Item[]; waiting?: boolean }) {
  const t = useTranslations('admin')
  const app = useTranslations('app')
  const locale = useLocale()
  const router = useRouter()
  const [chosen, setChosen] = useState<ReadonlySet<string>>(new Set())
  const [failed, setFailed] = useState<'some' | 'all' | null>(null)
  const [pending, startTransition] = useTransition()
  const problem = <FieldError>{failed === 'all' ? app('error') : failed === 'some' && t('changed')}</FieldError>
  if (!items.length) return <>{problem}<p className="border-t border-dotted border-line py-6 text-[17px] text-soft">{waiting ? t('noneWaiting') : t('nonePublic')}</p></>

  const answer = (decision: 'public' | 'refused') =>
    startTransition(async () => {
      const seen = items.filter((item) => chosen.has(item.slug)).map(({ slug, rev }) => ({ slug, rev }))
      const changed = await callAction(() => reviewAction({ seen, answer: decision })).catch(() => null)
      setFailed(changed === null ? 'all' : changed < seen.length ? 'some' : null)
      if (changed !== null) router.refresh()
    })
  const toggle = (slug: string) => {
    const next = new Set(chosen)
    if (!next.delete(slug)) next.add(slug)
    setChosen(next)
  }
  const box = 'size-5 shrink-0 accent-(--gold)'
  return (
    <div>
      <div className="sticky top-0 z-10 flex flex-wrap items-center gap-x-5 gap-y-2 border-b border-line bg-bg py-3">
        <label className="flex min-h-11 cursor-pointer items-center gap-3 text-[17px]">
          <input type="checkbox" className={box} checked={chosen.size === items.length} onChange={(event) => setChosen(new Set(event.target.checked ? items.map((item) => item.slug) : []))} />
          {t('all')}
        </label>
        <span aria-live="polite" className="me-auto text-[15px] text-muted">{t('chosen', counted(locale, chosen.size))}</span>
        {waiting && <Button className="min-h-11 text-base" disabled={pending || !chosen.size} aria-busy={pending} onClick={() => answer('public')}>{t('approve')}</Button>}
        <Button variant="danger" className="min-h-11 text-base" disabled={pending || !chosen.size} aria-busy={pending} onClick={() => answer('refused')}>{waiting ? t('refuse') : t('remove')}</Button>
      </div>
      {problem}
      <ul>
        {items.map((item) => (
          <li key={item.slug} className="flex items-start gap-3 border-b border-dotted border-line py-4">
            <label className="flex min-w-0 flex-1 cursor-pointer items-start gap-3">
              <input type="checkbox" className={`${box} mt-2`} checked={chosen.has(item.slug)} onChange={() => toggle(item.slug)} />
              <span className="flex min-w-0 flex-col gap-1">
                <bdi className="font-display text-2xl leading-9 break-words">{item.name}</bdi>
                {item.dua && <bdi className="text-[17px] leading-7 break-words text-soft">{item.dua}</bdi>}
                {item.readers.length > 0 && <span className="text-[15px] leading-6 break-words text-muted">{t('readers')} <bdi>{item.readers.join(' / ')}</bdi></span>}
              </span>
            </label>
            <Link href={`/k/${item.slug}`} target="_blank" aria-label={t('openLabel', { name: item.name })} className="flex min-h-11 shrink-0 items-center px-2 text-[15px] text-gold">{t('open')}</Link>
          </li>
        ))}
      </ul>
    </div>
  )
}
