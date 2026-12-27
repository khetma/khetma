'use client'

import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { Button } from '@/components/ui/button'

/** The phone's own share menu, or the clipboard where there is none. */
export function ShareButton({ url, title }: { url: string; title: string }) {
  const t = useTranslations()
  const [copied, setCopied] = useState(false)
  return (
    <Button
      variant="outline"
      onClick={async () => {
        try {
          if (navigator.share) return await navigator.share({ url, title })
          await navigator.clipboard.writeText(url)
          setCopied(true)
          setTimeout(() => setCopied(false), 2000)
        } catch (error) {
          // Closing the share menu is not a failure.
          if (!(error instanceof DOMException && error.name === 'AbortError')) window.prompt(t('share.copy'), url)
        }
      }}
    >
      <span aria-live="polite">{copied ? t('share.copied') : t('app.share')}</span>
    </Button>
  )
}
