import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

const OUTER = 'M1 4000V230.9C1 209.1 6.5 198.2 22.8 193.8C9.2 167.6 13.7 128.3 48.3 102.1C88.4 73.7 157.5 49.7 183 1.7C208.5 49.7 277.6 73.7 317.7 102.1C352.3 128.3 356.8 167.6 343.2 193.8C359.5 198.2 365 209.1 365 230.9V4000Z'
const INNER = 'M8 4000V230.3C8 209.7 13.2 199.4 29 195.2C15.9 170.5 20.2 133.3 53.5 108.5C92 81.7 158.5 59 183 13.6C207.5 59 274 81.7 312.5 108.5C345.8 133.3 350.1 170.5 337 195.2C352.8 199.4 358 209.7 358 230.3V4000Z'

/** Card shaped like a mosque arch. The drawing is far taller than any card and is cut at the bottom. */
export function ArchCard({ children, className, plainWide }: {
  children: ReactNode
  className?: string
  /** Drops the arch on wide screens, where the page has a layout of its own. */
  plainWide?: boolean
}) {
  return (
    <div className={cn('relative mx-auto w-[calc(100%-24px)] max-w-[366px] overflow-hidden', plainWide && 'lg:mx-0 lg:w-full lg:max-w-none lg:overflow-visible')}>
      <svg aria-hidden="true" className={cn('absolute inset-0 size-full', plainWide && 'lg:hidden')} viewBox="0 0 366 4000" preserveAspectRatio="xMidYMin slice">
        <path d={OUTER} fill="none" stroke="var(--gold)" strokeOpacity="0.65" />
        <path d={INNER} fill="var(--card)" stroke="var(--gold)" strokeOpacity="0.22" />
      </svg>
      <div className={cn('relative flex flex-col px-8', plainWide && 'lg:px-0', className)}>{children}</div>
    </div>
  )
}

/** Small arch filled with light: one completed part or khatma. */
export function LitArch({ className, stretch }: { className?: string; stretch?: boolean }) {
  return (
    <svg aria-hidden="true" className={className} viewBox="0 0 66 112" preserveAspectRatio={stretch ? 'none' : undefined}>
      <path
        d="M1 111V46.1C1 41.9 2 39.8 4.8 38.9C2.4 33.8 3.2 26.2 9.3 21.2C16.4 15.7 28.5 11 33 1.7C37.5 11 49.6 15.7 56.7 21.2C62.8 26.2 63.6 33.8 61.2 38.9C64 39.8 65 41.9 65 46.1V111Z"
        fill="url(#lit)"
        stroke={stretch ? 'var(--lit-2)' : undefined}
        vectorEffect={stretch ? 'non-scaling-stroke' : undefined}
      />
    </svg>
  )
}

/** Gradient shared by every LitArch on the page. */
export const LitGradient = () => (
  <svg aria-hidden="true" width="0" height="0" className="absolute">
    <defs>
      <linearGradient id="lit" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="var(--lit-1)" />
        <stop offset="0.5" stopColor="var(--lit-2)" />
        <stop offset="1" stopColor="var(--lit-3)" />
      </linearGradient>
    </defs>
  </svg>
)
