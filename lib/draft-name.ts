'use client'

import { useSyncExternalStore } from 'react'

/**
 * The name typed on the start page. It fills the examples there and is waiting on the create page.
 * It lives in memory only: a name in the address would end up in histories and server logs.
 */
let name = ''
const listeners = new Set<() => void>()

export const getDraftName = () => name
export function setDraftName(value: string) {
  name = value
  for (const listener of listeners) listener()
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}
export const useDraftName = () => useSyncExternalStore(subscribe, getDraftName, () => '')
