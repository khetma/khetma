import { digits } from '@/lib/format'
import { cn } from '@/lib/utils'

export type MushafBlock = {
  surah: string
  opens: boolean
  bismillah: string | null
  ayahs: { key: string; number: number; text: string }[]
}

const mark = (number: number) => `\u06dd${digits('ar', number)}`

/** One mushaf page on paper. The Quran text is always Arabic and right to left, in both languages. */
export function MushafPage({ blocks, page, playing, className, label, ayahLabel, onAyah }: {
  blocks: MushafBlock[]
  page: number
  playing: string | null
  className?: string
  /** Says where in the part this page is. The focus comes here after a page is turned. */
  label?: string
  /** Names the button on each ayah's number. */
  ayahLabel?: (number: number) => string
  /** Makes every ayah something to press. */
  onAyah?: (key: string) => void
}) {
  return (
    <article lang="ar" dir="rtl" data-sheet tabIndex={-1} aria-label={label} className={cn('flex-col outline-none bg-paper p-[9px] text-ink', className ?? 'flex')}>
      <div className="flex flex-1 flex-col border border-paper-line p-1">
        <div className="flex flex-1 flex-col items-center gap-2 border border-paper-line px-[13px] pt-3.5 pb-2.5 lg:px-7 lg:pt-6">
          {blocks.map((block) => (
            <section key={block.ayahs[0]!.key} className="flex w-full flex-col items-center gap-2">
              {block.opens && <SurahBanner name={block.surah} />}
              {block.bismillah && <p className="font-quran text-2xl leading-[52px]">{block.bismillah}</p>}
              <p className="w-full text-justify font-quran text-[23px] leading-[51px] lg:text-[26px] lg:leading-[56px]" style={{ textAlignLast: 'center' }}>
                {block.ayahs.map((ayah) => (
                  <span
                    key={ayah.key}
                    data-ayah={ayah.key}
                    className={cn(playing === ayah.key ? 'bg-paper-mark' : onAyah && 'hover:bg-paper-mark/45', onAyah && 'cursor-pointer')}
                    // Selecting text to copy it also ends in a click.
                    onClick={onAyah && (() => window.getSelection()?.isCollapsed !== false && onAyah(ayah.key))}
                  >
                    {ayah.text}{' '}
                    {/* The number is the real button, for keyboards and screen readers. */}
                    {onAyah ? (
                      <button type="button" aria-haspopup="dialog" aria-label={ayahLabel?.(ayah.number)} className="text-ink-gold">{mark(ayah.number)}</button>
                    ) : (
                      <span className="text-ink-gold">{mark(ayah.number)}</span>
                    )}{' '}
                  </span>
                ))}
              </p>
            </section>
          ))}
          <span className="mt-auto font-display text-xl leading-[30px]">{digits('ar', page)}</span>
        </div>
      </div>
    </article>
  )
}

const SurahBanner = ({ name }: { name: string }) => (
  <div className="relative flex h-16 w-full max-w-[312px] items-center justify-center">
    <svg aria-hidden="true" viewBox="0 0 312 64" className="absolute inset-0 size-full">
      <path
        d="M34.3 1H277.7C288 1 286 17.6 298 19.8C303 21.1 305 27.2 311 32C305 36.8 303 42.9 298 44.2C286 46.4 288 63 277.7 63H34.3C24 63 26 46.4 14 44.2C9 42.9 7 36.8 1 32C7 27.2 9 21.1 14 19.8C26 17.6 24 1 34.3 1Z"
        fill="var(--green-deep)"
        stroke="var(--paper-line)"
      />
      <path d="M44 6H268M44 58H268" stroke="var(--paper-line)" />
    </svg>
    <h2 className="relative font-display text-[28px] leading-[42px] text-lamp">سورة {name}</h2>
  </div>
)
