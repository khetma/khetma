'use client'

import { useLocale } from 'next-intl'
import { useEffect, useRef, useState } from 'react'

type Track = { key: string; url: string }
export type RecitationState = 'idle' | 'loading' | 'playing' | 'failed'

// One player for as long as the site is open. Phones only let sound start from a tap, and count that
// for the player that was tapped: a new one on the next page would stay silent.
let player: HTMLAudioElement | undefined
const sound = () => {
  if (!player) {
    player = new Audio()
    player.preload = 'none'
  }
  return player
}
/** The page that a listener is being taken to, which goes on playing by itself. */
let carriedTo: string | null = null

/**
 * Plays the visible pages ayah by ayah, streaming from Quran Foundation. Nothing loads until
 * somebody asks to listen. After the last ayah, `next` turns the page and gives the `place` of the
 * new one, which goes on from there, or null at the end of the part.
 */
export function useRecitation(place: string, firstReciter: number | null, visible: () => { page: number; ayahs: string[] }[], next: () => string | null) {
  const locale = useLocale()
  const tracks = useRef<Track[]>([])
  const index = useRef(0)
  const reciter = useRef(firstReciter)
  // Goes up with every request, so an answer that arrives after a newer one is dropped.
  const request = useRef(0)
  // The ayah to go back to when the reciter changes while paused.
  const resume = useRef<string>(undefined)
  const [state, setState] = useState<RecitationState>('idle')
  const [ayah, setAyah] = useState<string | null>(null)

  const stop = (next: RecitationState) => {
    request.current++
    sound().pause()
    setState(next)
    setAyah(null)
  }
  const play = async () => {
    const track = tracks.current[index.current]
    if (!track) return stop('failed')
    if (sound().src !== track.url) sound().src = track.url
    setAyah(track.key)
    const asked = request.current
    try {
      await sound().play()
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
    if (!sound().src) sound().load()
    else if (from) sound().pause()
    setState('loading')
    // Turning a tablet can bring another page into view.
    if (!tracks.current.some((track) => !from || track.key === from)) {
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
      if (sound().src === tracks.current[at]!.url) sound().currentTime = 0
    }
    await play()
  }

  /** Goes on by itself on the page that is about to open. */
  const carryTo = (to: string) => {
    stop('loading')
    carriedTo = to
  }
  const ended = () => {
    if (index.current + 1 < tracks.current.length) {
      index.current += 1
      void play()
    } else {
      index.current = 0
      stop('idle')
      const to = next()
      if (to) carryTo(to)
    }
  }
  const latest = useRef({ start, ended, stop })
  useEffect(() => { latest.current = { start, ended, stop } })
  useEffect(() => {
    const audio = sound()
    audio.onended = () => latest.current.ended()
    audio.onerror = () => { if (tracks.current.length) latest.current.stop('failed') }
    const timer = setTimeout(() => {
      if (carriedTo === place) void latest.current.start()
      carriedTo = null
    })
    return () => {
      clearTimeout(timer)
      audio.onended = null
      audio.onerror = null
      audio.pause()
    }
  }, [place])

  return {
    state,
    ayah,
    start,
    toggle: () => {
      if (state !== 'playing') return start()
      request.current++
      sound().pause()
      setState('idle')
    },
    carryTo,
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
  }
}
