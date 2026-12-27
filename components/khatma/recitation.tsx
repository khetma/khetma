'use client'

import { useLocale, useTranslations } from 'next-intl'
import { useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { PlayIcon } from '@/components/ui/icons'

type Track = { key: string; url: string }

/** Plays the visible pages ayah by ayah, streaming from Quran Foundation. Nothing loads until Listen is pressed. */
export function Recitation({ visible, onAyah }: {
  visible: () => { page: number; ayahs: string[] }[]
  onAyah: (key: string | null) => void
}) {
  const t = useTranslations('reader')
  const locale = useLocale()
  const audio = useRef<HTMLAudioElement>(null)
  const tracks = useRef<Track[]>([])
  const index = useRef(0)
  const [state, setState] = useState<'idle' | 'loading' | 'playing' | 'failed'>('idle')
  const [reciter, setReciter] = useState('')

  useEffect(() => {
    const element = audio.current
    return () => element?.pause()
  }, [])

  const fail = () => {
    setState('failed')
    onAyah(null)
  }
  const play = async () => {
    const track = tracks.current[index.current]
    if (!audio.current || !track) return fail()
    if (audio.current.src !== track.url) audio.current.src = track.url
    onAyah(track.key)
    try {
      await audio.current.play()
      setState('playing')
    } catch (error) {
      // Pausing before the sound starts also rejects play(); that is not a failure.
      if (!(error instanceof DOMException && error.name === 'AbortError')) fail()
    }
  }
  const toggle = async () => {
    if (state === 'playing') {
      audio.current?.pause()
      setState('idle')
      return
    }
    setState('loading')
    if (!tracks.current.length) {
      try {
        const pages = await Promise.all(visible().map(async ({ page, ayahs }) => {
          const response = await fetch(`/api/audio/${page}?locale=${locale}`)
          if (!response.ok) throw new Error('unavailable')
          const data = (await response.json()) as { reciter: string; files: Track[] }
          // A part can start or end in the middle of a page.
          return { reciter: data.reciter, files: data.files.filter((file) => ayahs.includes(file.key)) }
        }))
        tracks.current = pages.flatMap((page) => page.files)
        setReciter(pages[0]?.reciter ?? '')
      } catch {
        return fail()
      }
    }
    await play()
  }

  return (
    <>
      <audio
        ref={audio}
        preload="none"
        onError={() => tracks.current.length > 0 && fail()}
        onEnded={() => {
          if (index.current + 1 < tracks.current.length) {
            index.current += 1
            void play()
          } else {
            index.current = 0
            setState('idle')
            onAyah(null)
          }
        }}
      />
      <Button variant="outline" className="flex-1 gap-2.5 px-3" aria-busy={state === 'loading'} disabled={state === 'loading'} onClick={toggle}>
        <PlayIcon playing={state === 'playing'} />
        {state === 'playing' ? t('pause') : t('listen')}
      </Button>
      {(state === 'failed' || reciter) && (
        <p role="status" className="order-last w-full text-center text-sm leading-[22px] text-muted">
          {state === 'failed' ? t('audioError') : t('recitation', { reciter })}
        </p>
      )}
    </>
  )
}
