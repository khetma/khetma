'use client'

import { useState } from 'react'
import styles from './home.module.css'
import { Window } from './window'

/** No fixed order, the way a family finishes its parts. */
const ORDER = [5, 19, 24, 0, 26, 14, 8, 23, 2, 18, 11, 27, 4, 20, 9, 29, 16, 1, 25, 12, 22, 6, 28, 13, 3, 21, 10, 17, 15, 7]

export function WindowsWall({ hint, label, juzs }: { hint: string; label: string; juzs: { n: string; range: string }[] }) {
  const [pointed, setPointed] = useState<number | null>(null)
  return (
    <div className={styles.wall}>
      <p aria-hidden="true">{pointed === null ? hint : juzs[pointed]!.range}</p>
      <div role="img" aria-label={label} onPointerLeave={() => setPointed(null)}>
        {juzs.map((juz, i) => (
          <span key={juz.n} onPointerEnter={() => setPointed(i)} style={{ '--delay': `${500 + ORDER[i]! * 110}ms` } as React.CSSProperties}>
            <Window state="open">
              <use href="#window" className={styles.glow} />
              <text x="33" y="72">{juz.n}</text>
            </Window>
          </span>
        ))}
      </div>
    </div>
  )
}
