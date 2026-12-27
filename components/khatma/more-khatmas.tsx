import { useLocale, useTranslations } from 'next-intl'
import { ButtonLink } from '@/components/ui/button'
import { digits } from '@/lib/format'
import type { Running } from '@/lib/server/khatma.service'
import { ProgressBar } from './progress-bar'
import { StartAnother } from './start-another'

const heading = 'font-display text-[27px] leading-10'

/** Khatmas being read for a person now: all of them, or on a khatma's own page the others. */
export function RunningKhatmas({ khatmas, title }: { khatmas: Running[]; title: string }) {
  const t = useTranslations('more')
  const status = useTranslations('khatma')
  const app = useTranslations('me')
  const locale = useLocale()
  const num = (value: number) => digits(locale, value)
  if (!khatmas.length) return null
  return (
    <section>
      <h2 className={heading}>{title}</h2>
      <ul className="grid gap-x-12 md:grid-cols-2">
        {khatmas.map(({ slug, total, done, reading, open }) => (
          <li key={slug} className="flex items-center gap-4 border-b border-dotted border-line py-4">
            <div className="flex min-w-0 flex-1 flex-col gap-2.5">
              <p className="text-base leading-6">{status('status', { doneCount: done, readingCount: reading, openCount: open, done: num(done), total: num(total), reading: num(reading), open: num(open) })}</p>
              <ProgressBar counts={{ done, reading, open }} />
            </div>
            <ButtonLink variant="outline" href={`/k/${slug}`} className="min-h-11 shrink-0 px-5 text-[15px]">{open ? t('join') : app('open')}</ButtonLink>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** Offers one more khatma next to the one being read, for when there are more people than parts. */
export function StartMore({ slug, memorialSlug, gender }: { slug: string; memorialSlug: string; gender: 'm' | 'f' }) {
  const t = useTranslations('more')
  const done = useTranslations('done')
  return (
    <section>
      <h2 className={heading}>{t('title')}</h2>
      <p className="mt-1 mb-4 max-w-[620px] text-base leading-[26px] text-muted">{t('text', { gender })}</p>
      <StartAnother variant="outline" memorialSlug={memorialSlug} from={slug} activeSlug={null} label={done('another', { gender })} className="md:max-w-[400px]" />
    </section>
  )
}
