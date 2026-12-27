import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

export const fieldClass =
  'block w-full border-0 border-b border-dotted border-gold bg-transparent p-0 text-fg rounded-none'

export const Input = ({ className, ...props }: ComponentProps<'input'>) => (
  <input className={cn(fieldClass, 'h-[46px] text-xl', className)} {...props} />
)

export const FieldError = ({ id, children }: { id?: string; children: React.ReactNode }) =>
  children ? (
    <p id={id} role="alert" className="pt-1.5 text-[15px] leading-6 text-danger">
      {children}
    </p>
  ) : null
