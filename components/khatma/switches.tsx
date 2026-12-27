'use client'

import { useLocale, useTranslations } from 'next-intl'
import { useRouter } from 'next/navigation'
import { Link, usePathname } from '@/i18n/navigation'

const itemClass = 'flex h-11 min-w-11 items-center justify-center px-2 text-[15px] transition-colors hover:text-gold'

/** Both labels are in the page and CSS shows the right one: the server can't know a device's theme. */
export function ThemeSwitch() {
  const t = useTranslations('app')
  const router = useRouter()
  return (
    <button
      type="button"
      className={itemClass}
      onClick={() => {
        const next = getComputedStyle(document.documentElement).colorScheme === 'light' ? 'dark' : 'light'
        document.documentElement.dataset.theme = next
        document.cookie = `theme=${next}; path=/; max-age=31536000; samesite=lax`
        router.refresh()
      }}
    >
      <span className="light:hidden">{t('themeLight')}</span>
      <span className="hidden light:inline">{t('themeDark')}</span>
    </button>
  )
}

export function LanguageSwitch() {
  const t = useTranslations('app')
  const locale = useLocale()
  const other = locale === 'ar' ? 'en' : 'ar'
  return (
    <Link href={usePathname()} locale={other} lang={other} className={itemClass}>
      {t('otherLanguage')}
    </Link>
  )
}
