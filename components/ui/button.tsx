import { cva, type VariantProps } from 'class-variance-authority'
import type { ComponentProps } from 'react'
import { Link } from '@/i18n/navigation'
import { cn } from '@/lib/utils'
import { ArrowIcon } from './icons'

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-3.5 rounded-full border px-6 text-center text-[17px] font-medium transition-opacity hover:opacity-85 disabled:opacity-50 aria-busy:opacity-60',
  {
    variants: {
      variant: {
        fill: 'min-h-14 border-fill bg-fill text-on-fill',
        outline: 'min-h-14 border-line-strong bg-[rgb(var(--veil)/0.35)] text-fg',
        text: 'min-h-11 border-transparent text-gold',
        danger: 'min-h-[54px] border-danger-line text-danger',
      },
    },
    defaultVariants: { variant: 'fill' },
  },
)

type Shared = VariantProps<typeof buttonVariants> & { arrow?: boolean }

export function Button({ variant, arrow, className, children, type = 'button', ...props }: ComponentProps<'button'> & Shared) {
  return (
    <button type={type} className={cn(buttonVariants({ variant }), className)} {...props}>
      {children}
      {arrow && <ArrowIcon />}
    </button>
  )
}

export function ButtonLink({ variant, arrow, className, children, ...props }: ComponentProps<typeof Link> & Shared) {
  return (
    <Link className={cn(buttonVariants({ variant }), className)} {...props}>
      {children}
      {arrow && <ArrowIcon />}
    </Link>
  )
}

export { buttonVariants }
