'use client'

import { useTranslations } from 'next-intl'
import { MessagePage } from '@/components/khatma/message-page'
import { Button } from '@/components/ui/button'

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  const t = useTranslations('errors')
  return (
    <MessagePage title={t('errorTitle')} text={t('errorText')}>
      <Button onClick={reset}>{t('retry')}</Button>
    </MessagePage>
  )
}
