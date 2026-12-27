'use client'

import { useLocale } from 'next-intl'
import { useEffect, useRef, useState } from 'react'

type Track = { key: string; url: string }
export type RecitationState = 'idle' | 'loading' | 'playing' | 'failed'

/**
 * Plays the visible pages ayah by ayah, streaming from Quran Foundation. Nothing loads until
 * somebody asks to listen. `audio` holds the props for the page's one <audio> element.
 */
export function useRecitation(firstReciter: number | null, visible: () => { page: number; ayahs: string[] }[]) {
  const locale = useLocale()
  const element = useRef<HTMLAudioElement>(null)
  const tracks = useRef<Track[]>([])
  const index = useRef(0)
  const reciter = useRef(firstReciter)
  // Goes up with every request, so an answer that arrives after a newer one is dropped.
  const request = useRef(0)
  // The ayah to go back to when the reciter changes while paused.
  const resume = useRef<string>(undefined)
  const [state, setState] = useState<RecitationState>('idle')
  const [ayah, setAyah] = useState<string | null>(null)

  useEffect(() => {
    const audio = element.current
    return () => audio?.pause()
  }, [])

  const stop = (next: RecitationState) => {
    request.current++
    element.current?.pause()
    setState(next)
    setAyah(null)
  }
  const play = async () => {
    const track = tracks.current[index.current]
    if (!element.current || !track) return stop('failed')
    if (element.current.src !== track.url) element.current.src = track.url
    setAyah(track.key)
    const asked = request.current
    try {
      await element.current.play()
      if (asked === request.current) setState('playing')
    } catch (error) {
      // Pausing or changing ayah before the sound starts also rejects play(); that is not a failure.
      if (asked === request.current && !(error instanceof DOMException && error.name === 'AbortError')) stop('failed')
    }
  }
  /** From the given ayah, or from where it was paused. */
  const start = async (wanted?: string) => {
    const from = wanted ?? resume.current
    resume.current = undefined
    const asked = ++request.current
    // Safari only lets sound start from a tap. Loading here, before any waiting, counts as one.
    if (!element.current?.src) element.current?.load()
    else if (from) element.current.pause()
    setState('loading')
    if (!tracks.current.length) {
      try {
        const query = new URLSearchParams({ locale, ...(reciter.current && { reciter: String(reciter.current) }) })
        const pages = await Promise.all(visible().map(async ({ page, ayahs }) => {
          const response = await fetch(`/api/audio/${page}?${query}`)
          if (!response.ok) throw new Error('unavailable')
          const data = (await response.json()) as { files: Track[] }
          // A part can start or end in the middle of a page.
          return data.files.filter((file) => ayahs.includes(file.key))
        }))
        if (asked !== request.current) return
        tracks.current = pages.flat()
      } catch {
        if (asked === request.current) stop('failed')
        return
      }
    }
    if (from) {
      const at = tracks.current.findIndex((track) => track.key === from)
      if (at < 0) return stop('failed')
      index.current = at
      if (element.current?.src === tracks.current[at]!.url) element.current.currentTime = 0
    }
    await play()
  }

  return {
    state,
    ayah,
    start,
    toggle: () => {
      if (state !== 'playing') return start()
      request.current++
      element.current?.pause()
      setState('idle')
    },
    /** Another voice. Goes on from the same ayah if one was playing. */
    choose: (id: number) => {
      const from = state === 'playing' || state === 'loading' ? (ayah ?? undefined) : undefined
      const next = tracks.current[index.current]?.key
      reciter.current = id
      tracks.current = []
      if (from) return start(from)
      stop('idle')
      // Paused: the next press on Listen starts that ayah again in the new voice.
      resume.current = next
    },
    audio: {
      ref: element,
      preload: 'none' as const,
      onError: () => tracks.current.length > 0 && stop('failed'),
      onEnded: () => {
        if (index.current + 1 < tracks.current.length) {
          index.current += 1
          void play()
        } else {
          index.current = 0
          stop('idle')
        }
      },
    },
  }
}
