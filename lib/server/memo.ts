import 'server-only'

/**
 * A small in-memory cache. People asking for the same thing at the same moment share one load, a
 * failed load is not kept, and past `max` entries the oldest goes, so memory can't grow without end.
 */
export function memo<T>(max: number) {
  const entries = new Map<string, { value: Promise<T>; expires: number }>()
  return {
    get(key: string, ttl: number | ((value: T) => number), load: () => Promise<T>): Promise<T> {
      const hit = entries.get(key)
      if (hit && hit.expires > Date.now()) return hit.value
      const entry = { value: load(), expires: Infinity }
      entries.delete(key)
      entries.set(key, entry)
      if (entries.size > max) entries.delete(entries.keys().next().value!)
      entry.value.then(
        (value) => { entry.expires = Date.now() + (typeof ttl === 'number' ? ttl : ttl(value)) },
        () => { if (entries.get(key) === entry) entries.delete(key) },
      )
      return entry.value
    },
    forget: (key: string) => entries.delete(key),
    clear: () => entries.clear(),
  }
}
