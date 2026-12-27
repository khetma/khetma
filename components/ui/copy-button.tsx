'use client'

import { useState } from 'react'

export function CopyButton({ value, label, copied }: { value: string; label: string; copied: string }) {
  const [done, setDone] = useState(false)
  return (
    <button
      type="button"
      className="h-11 shrink-0 text-base font-medium text-gold"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value)
        } catch {
          // Clipboard access can be refused; the browser's own prompt still lets people copy.
          window.prompt(label, value)
          return
        }
        setDone(true)
        setTimeout(() => setDone(false), 2000)
      }}
    >
      <span aria-live="polite">{done ? copied : label}</span>
    </button>
  )
}
