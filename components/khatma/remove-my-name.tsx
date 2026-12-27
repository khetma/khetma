'use client'

import { useTranslations } from 'next-intl'
import { removeNameAction } from '@/app/actions/khatma.actions'
import { ConfirmButton } from './confirm-button'

export function RemoveMyName({ slug }: { slug: string }) {
  const t = useTranslations('footer')
  return (
    <ConfirmButton
      variant="text"
      className="px-3 text-[15px] font-normal text-muted underline decoration-dotted underline-offset-4"
      label={t('removeName')}
      title={t('removeConfirm')}
      text={t('removeConfirmText')}
      action={() => removeNameAction(slug)}
    />
  )
}
