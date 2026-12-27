'use client'

import { useTranslations } from 'next-intl'
import { type FormEvent, useRef, useState } from 'react'
import { useRouter } from '@/i18n/navigation'
import { setDraftName, useDraftName } from '@/lib/draft-name'
import { slugFromLink } from '@/lib/share-link'
import styles from './home.module.css'

/** The two ways in: name somebody and start, or open a link you were sent. */
export function Start() {
  const t = useTranslations('home')
  const router = useRouter()
  const name = useDraftName()
  const [link, setLink] = useState('')
  const [note, setNote] = useState<'linkInvalid' | 'linkMoved' | null>(null)
  const linkRef = useRef<HTMLInputElement>(null)

  const begin = (event: FormEvent) => {
    event.preventDefault()
    router.push('/new')
  }
  const open = (event: FormEvent) => {
    event.preventDefault()
    const slug = slugFromLink(link)
    if (slug) return router.push(`/k/${slug}`)
    setNote('linkInvalid')
    linkRef.current?.focus()
  }

  return (
    <>
      <form onSubmit={begin} className={styles.entry}>
        <label htmlFor="who">{t('for')}</label>
        <input
          id="who"
          value={name}
          onChange={(event) => setDraftName(event.target.value)}
          onPaste={(event) => {
            const text = event.clipboardData.getData('text')
            if (!text.includes('/k/') || !slugFromLink(text)) return
            event.preventDefault()
            setLink(text.trim())
            setNote('linkMoved')
            linkRef.current?.focus()
          }}
          placeholder={t('namePlaceholder')}
          maxLength={80}
          autoComplete="off"
        />
        <button type="submit">{t('start')}</button>
      </form>
      <div className={styles.under}>
        <p>{t('promise')}</p>
        <form onSubmit={open} noValidate className={styles.paste}>
          <label htmlFor="link">{t('linkLabel')}</label>
          <div>
            <input
              ref={linkRef}
              id="link"
              value={link}
              onChange={(event) => { setLink(event.target.value); setNote(null) }}
              inputMode="url"
              placeholder={t('linkPlaceholder')}
              autoComplete="off"
              aria-invalid={note === 'linkInvalid'}
              aria-describedby="link-note"
            />
            <button type="submit">{t('open')}</button>
          </div>
        </form>
      </div>
      <p id="link-note" role="status" className={styles.note}>{note && t(note)}</p>
    </>
  )
}

/** The typed name inside an example, or a made-up one until somebody types. */
export const TypedName = ({ sample }: { sample: string }) => <bdi>{useDraftName().trim() || sample}</bdi>

/** Goes back up to the name box. */
export const BackToName = ({ label }: { label: string }) => (
  <button type="button" className={styles.button} onClick={() => document.getElementById('who')?.focus()}>{label}</button>
)
