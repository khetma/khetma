'use client'

import { type ReactNode, useLayoutEffect, useRef } from 'react'

/** Modal bottom sheet. Mount it to open it; `onClose` runs on Escape, on a tap outside, or on demand. */
export function Sheet({ labelledBy, onClose, children }: { labelledBy: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  // Before the browser paints, and before the dialog leaves the page: only then can closing it give the focus back.
  useLayoutEffect(() => {
    const dialog = ref.current
    if (dialog && !dialog.open) dialog.showModal()
    return () => dialog?.close()
  }, [])
  return (
    <dialog
      ref={ref}
      className="sheet"
      aria-labelledby={labelledBy}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      onClick={(event) => {
        if (event.target !== ref.current) return
        const box = ref.current.getBoundingClientRect()
        if (event.clientY < box.top || event.clientX < box.left || event.clientX > box.right) onClose()
      }}
    >
      {children}
    </dialog>
  )
}
