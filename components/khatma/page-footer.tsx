import { useTranslations } from 'next-intl'
import { Link } from '@/i18n/navigation'
import { appUrl, contactEmail } from '@/lib/server/env'
import { cn } from '@/lib/utils'
import { AddMyName } from './add-my-name'
import { RemoveMyName } from './remove-my-name'

/** Quiet links at the end of a page with people's names on it. */
export function PageFooter({ path, removeNameFrom, addNameTo, manage, device, className }: {
  /** This page, with its language, for the report. */
  path: string
  /** The khatma this visitor's own name is on, if it is. */
  removeNameFrom?: string | false
  /** Where this visitor has parts they took their name off. */
  addNameTo?: { slug: string; savedName: string; listed: boolean } | false
  manage?: string | false
  /** For a reader's own link to another browser: where it is, and whether they hold a part here. */
  device?: { href: string; holds: boolean } | false
  className?: string
}) {
  const t = useTranslations('footer')
  const email = contactEmail()
  const link = 'flex min-h-11 items-center px-3 text-[15px] text-muted underline decoration-dotted underline-offset-4 hover:text-gold'
  return (
    <footer className={cn('flex flex-wrap items-center justify-center gap-x-4', className)}>
      <Link href="/me" className={link}>{t('mine')}</Link>
      {manage && <Link href={manage} className={link}>{t('manage')}</Link>}
      {device && <Link href={device.href} className={link}>{device.holds ? t('device') : t('claimedElsewhere')}</Link>}
      {removeNameFrom && <RemoveMyName slug={removeNameFrom} />}
      {addNameTo && <AddMyName {...addNameTo} />}
      <Link href="/privacy" className={link}>{t('privacy')}</Link>
      {email && (
        <a href={`mailto:${email}?subject=${encodeURIComponent(t('reportSubject'))}&body=${encodeURIComponent(`${appUrl()}${path}\n\n`)}`} className={link}>
          {t('report')}
        </a>
      )}
    </footer>
  )
}
