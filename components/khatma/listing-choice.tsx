'use client'

import { useTranslations } from 'next-intl'
import { useState, useTransition } from 'react'
import { listingAction } from '@/app/actions/khatma.actions'
import { Button } from '@/components/ui/button'
import { FieldError } from '@/components/ui/field'
import { useRouter } from '@/i18n/navigation'
import { callAction } from '@/lib/call-action'

type Listing = 'private' | 'waiting' | 'public' | 'refused'

/** On the manage page: whether strangers can find this khatma and join. */
export function ListingChoice({ slug, listing }: { slug: string; listing: Listing }) {
  const t = useTranslations('manage')
  const app = useTranslations('app')
  const router = useRouter()
  const [failed, setFailed] = useState(false)
  const [pending, startTransition] = useTransition()
  const asks = listing === 'private' || listing === 'refused'
  return (
    <div>
      <div role="status" className="mb-4">
        <p className="text-[17px] leading-7 text-gold">{t('listingState', { listing })}</p>
        <p className="text-base leading-[26px] text-muted">{t('listing', { listing })}</p>
      </div>
      <Button
        variant="outline"
        className="w-full"
        disabled={pending}
        aria-busy={pending}
        onClick={() => startTransition(async () => {
          setFailed(!(await callAction(() => listingAction(slug, asks)).catch(() => false)))
          router.refresh()
        })}
      >
        {t('listingButton', { listing })}
      </Button>
      <FieldError>{failed && app('error')}</FieldError>
    </div>
  )
}
