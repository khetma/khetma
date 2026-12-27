'use client'

import { useLinkStatus } from 'next/link'

/** A thin light along the top while the tapped link's page is on its way. Quick pages never show it. */
export function LinkPending() {
  return useLinkStatus().pending ? <span aria-hidden="true" className="pending-bar" /> : null
}
