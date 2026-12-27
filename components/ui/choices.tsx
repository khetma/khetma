'use client'

import { cn } from '@/lib/utils'

/** A row of radio buttons. */
export function Choices<T extends string>({ label, hideLabel, columns = 2, options, value, onChange }: {
  label: string
  hideLabel?: boolean
  columns?: 2 | 3
  options: { value: T; label: string }[]
  value: T
  onChange: (value: T) => void
}) {
  return (
    <fieldset className="min-w-0">
      <legend className={hideLabel ? 'sr-only' : 'pb-1 text-[15px] text-gold'}>{label}</legend>
      <div className={cn('grid gap-x-3.5', columns === 3 ? 'grid-cols-3' : options.length === 4 ? 'grid-cols-2 lg:grid-cols-4' : 'grid-cols-2')}>
        {options.map((option) => {
          const on = option.value === value
          return (
            <label
              key={option.value}
              className={cn(
                'flex min-h-[50px] cursor-pointer items-center gap-[9px] border-b border-dotted text-[17px] has-focus-visible:outline-2 has-focus-visible:outline-gold',
                on ? 'border-gold text-fg' : 'border-idle text-muted hover:text-fg',
              )}
            >
              <input type="radio" className="sr-only" name={label} checked={on} onChange={() => onChange(option.value)} />
              <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" className={cn('shrink-0', on ? 'text-gold' : 'text-idle')}>
                <circle cx="8" cy="8" r="7" fill="none" stroke="currentColor" />
                {on && <circle cx="8" cy="8" r="3.6" fill="currentColor" />}
              </svg>
              {option.label}
            </label>
          )
        })}
      </div>
    </fieldset>
  )
}
