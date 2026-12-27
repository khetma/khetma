import type { CSSProperties, ReactNode } from 'react'
import { useTranslations } from 'next-intl'
import { BackIcon } from '@/components/ui/icons'
import { Link } from '@/i18n/navigation'
import { cn } from '@/lib/utils'
import { LanguageSwitch, ThemeSwitch } from './switches'

const VEILS = { arch: 'veil-arch', dawn: 'veil-dawn' }

/** Decorative picture behind the top of a page. Wide screens get the wide picture. */
export function Hero({ picture, height, wideHeight = '600px', opacity = 1, wideOpacity = opacity, position = '50% 50%' }: {
  picture: keyof typeof VEILS
  height: string
  wideHeight?: string
  opacity?: number
  wideOpacity?: number
  position?: string
}) {
  return (
    <div aria-hidden="true" className={cn('hero', VEILS[picture])} style={{ '--hero': height, '--hero-wide': wideHeight } as CSSProperties}>
      <div className="hero-picture md:hidden" style={{ backgroundImage: `var(--img-${picture})`, backgroundPosition: position, opacity }} />
      <div className="hero-picture hidden md:block" style={{ backgroundImage: 'var(--img-wide)', backgroundPosition: '50% 78%', opacity: wideOpacity }} />
    </div>
  )
}

/** The word itself, in Reem Kufi. */
export function Logo({ className }: { className?: string }) {
  return <Link href="/" className={cn('font-logo text-[32px] leading-[1.4]', className)}>{useTranslations('app')('name')}</Link>
}

/** Header on wide screens. */
export function WideBar({ back, title, end, className }: { back?: string; title?: ReactNode; end?: ReactNode; className?: string }) {
  const t = useTranslations('app')
  return (
    <header className={cn('shell relative z-10 h-[88px] w-full shrink-0 items-center justify-between', className ?? 'hidden lg:flex')}>
      <div className="flex items-center gap-7">
        <Logo />
        {back && back !== '/' && (
          <Link href={back} className="flex h-11 items-center gap-2 text-[17px]">
            <BackIcon />
            {title ?? t('back')}
          </Link>
        )}
      </div>
      <div className="flex items-center">
        {end}
        <Link href="/me" className="flex h-11 items-center px-2 text-[15px] transition-colors hover:text-gold">{t('mine')}</Link>
        <ThemeSwitch />
        <LanguageSwitch />
      </div>
    </header>
  )
}

export function TopBar({ wideTitle, ...props }: { back: string; title?: ReactNode; wideTitle?: ReactNode; end?: ReactNode }) {
  const t = useTranslations('app')
  return (
    <>
      <header className="relative mx-auto flex h-16 w-full max-w-[480px] shrink-0 items-center justify-between px-3 lg:hidden">
        <Link href={props.back} aria-label={t('back')} className="flex size-11 items-center justify-center">
          <BackIcon />
        </Link>
        <span className="text-base">{props.title}</span>
        {props.end ?? <span className="w-11" />}
      </header>
      <WideBar {...props} title={wideTitle ?? props.title} />
    </>
  )
}

/** Phone-width page column. Wide screens use the whole page. */
export const Column = ({ children, className }: { children: ReactNode; className?: string }) => (
  <div className={cn('relative mx-auto flex w-full max-w-[430px] flex-1 flex-col lg:max-w-none', className)}>{children}</div>
)

export const Page = ({ children }: { children: ReactNode }) => (
  <main className="relative flex min-h-dvh flex-col overflow-x-clip">{children}</main>
)
