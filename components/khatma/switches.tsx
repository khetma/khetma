'use client'

import { useLocale, useTranslations } from 'next-intl'
import { useRouter } from 'next/navigation'
import { MoonIcon, SunIcon } from '@/components/ui/icons'
import { Link, usePathname } from '@/i18n/navigation'
import { changeTheme } from '@/lib/theme-change'

const itemClass = 'flex h-11 min-w-11 items-center justify-center px-2 text-[15px] transition-colors hover:text-gold'

/** Shows what a press changes to. Both icons are in the page and CSS shows the right one: the server can't know a device's theme. */
export function ThemeSwitch() {
  const t = useTranslations('app')
  const router = useRouter()
  return (
    <button
      type="button"
      className={itemClass}
      onClick={async (event) => {
        const now = document.documentElement.dataset.theme ?? getComputedStyle(document.documentElement).colorScheme
        const next = now === 'light' ? 'dark' : 'light'
        document.cookie = `theme=${next}; path=/; max-age=31536000; samesite=lax`
        await changeTheme(next, event.currentTarget)
        router.refresh()
      }}
    >
      <span className="light:hidden" title={t('themeLight')}><SunIcon /><span className="sr-only">{t('themeLight')}</span></span>
      <span className="hidden light:inline" title={t('themeDark')}><MoonIcon /><span className="sr-only">{t('themeDark')}</span></span>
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
