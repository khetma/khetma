'use client'

import { useTranslations } from 'next-intl'
import { useTransition } from 'react'
import { deleteAccountAction, signOutAction } from '@/app/actions/account.actions'
import { Button } from '@/components/ui/button'
import { useRouter } from '@/i18n/navigation'
import { callAction } from '@/lib/call-action'
import { ConfirmButton } from './confirm-button'

export function AccountActions() {
  const t = useTranslations('me')
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  return (
    <div className="flex flex-wrap items-center gap-x-2">
      <Button
        variant="text"
        className="px-2"
        disabled={pending}
        aria-busy={pending}
        onClick={() => startTransition(async () => { await callAction(signOutAction).catch(() => false); router.refresh() })}
      >
        {t('signOut')}
      </Button>
      <ConfirmButton variant="text" className="px-2 text-muted" label={t('delete')} title={t('deleteConfirm')} text={t('deleteText')} action={deleteAccountAction} onDone={() => router.refresh()} />
    </div>
  )
}
