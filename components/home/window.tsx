import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'
import styles from './home.module.css'

const SHAPE = 'M1 83V46.1C1 41.9 2 39.8 4.8 38.9C2.4 33.8 3.2 26.2 9.3 21.2C16.4 15.7 28.5 11 33 1.7C37.5 11 49.6 15.7 56.7 21.2C62.8 26.2 63.6 33.8 61.2 38.9C64 39.8 65 41.9 65 46.1V83Z'

/** The outline every window on the page reuses. */
export const WindowShape = () => (
  <svg aria-hidden="true" width="0" height="0" className="absolute">
    <defs><path id="window" d={SHAPE} /></defs>
  </svg>
)

/** One juz as a mosque window: open, being read, or lit once it is read. */
export const Window = ({ state, children }: { state: 'open' | 'reading' | 'lit'; children?: ReactNode }) => (
  <svg aria-hidden="true" viewBox="0 0 66 84" className={cn(styles.window, styles[state])}>
    <use href="#window" />
    {children}
  </svg>
)
