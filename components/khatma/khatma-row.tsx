import type { ReactNode } from 'react'
import { UserText } from '@/components/ui/user-text'
import { ProgressBar } from './progress-bar'

/** One khatma in a list: the name, how far it is, and what can be done with it. */
export const KhatmaRow = ({ name, dua, status, counts, children }: {
  name: string; dua?: string; status: string; counts: { done: number; reading: number; open: number }; children: ReactNode
}) => (
  <li className="flex min-w-0 flex-col gap-3 border-t border-dotted border-gold pt-5">
    <h2 className="font-display text-[28px] leading-10 break-words ltr:text-2xl"><UserText>{name}</UserText></h2>
    {dua && <p className="-mt-2 line-clamp-3 font-display text-[19px] leading-8 break-words text-soft ltr:text-base ltr:leading-7"><UserText>{dua}</UserText></p>}
    <p className="mt-auto text-[15px] leading-6 text-muted">{status}</p>
    <ProgressBar counts={counts} />
    <div className="flex flex-wrap items-center gap-x-2">{children}</div>
  </li>
)
