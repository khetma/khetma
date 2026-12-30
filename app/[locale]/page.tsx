import type { Metadata } from 'next'
import { useLocale, useTranslations } from 'next-intl'
import { getLocale, getTranslations } from 'next-intl/server'
import styles from '@/components/home/home.module.css'
import { ReaderShare } from '@/components/home/reader-share'
import { BackToName, Start, TypedName } from '@/components/home/start'
import { Window, WindowShape } from '@/components/home/window'
import { WindowsWall } from '@/components/home/windows-wall'
import { Logo } from '@/components/khatma/chrome'
import { LanguageSwitch, ThemeSwitch } from '@/components/khatma/switches'
import { Link } from '@/i18n/navigation'
import type { Locale } from '@/i18n/routing'
import { digits } from '@/lib/format'
import { quran } from '@/lib/quran/data'
import { partRange, partSurahs } from '@/lib/quran/parts'
import { appUrl, publicListOn } from '@/lib/server/env'
import { publicPage } from '@/lib/server/seo'

const JUZS = Array.from({ length: 30 }, (_, i) => i + 1)
const STEPS = [1, 2, 3, 4] as const
const FACTS = [1, 2, 3] as const
const MESSAGES = [1, 2, 3] as const
const QUESTIONS = [7, 1, 2, 3, 4, 5, 6] as const

/** The example khatma page: made-up readers, with gaps where a juz is still open. */
const READERS: Record<Locale, string[]> = {
  ar: ['أحمد', 'فاطمة', 'محمد', 'مريم', 'خالد', 'أم يوسف', 'ياسين', 'سلمى', 'كريم', 'هدى', '', 'نور', 'زياد', 'ياسين', 'مريم', 'حسن', '', 'ليلى', 'منى', 'طارق', 'رضوى', '', 'سلمى', 'أحمد', '', 'إيمان', '', '', '', 'أم يوسف'],
  en: ['Ahmad', 'Fatima', 'Mohamed', 'Maryam', 'Khaled', 'Yusuf', 'Yasin', 'Salma', 'Karim', 'Huda', '', 'Nour', 'Ziad', 'Yasin', 'Maryam', 'Hasan', '', 'Layla', 'Mona', 'Tarek', 'Radwa', '', 'Salma', 'Ahmad', '', 'Iman', '', '', '', 'Yusuf'],
}
const READING = new Set([9, 13, 16, 19, 24])
const CLAIMED_IN_CHAT = new Set([3, 5, 8, 9, 12, 17, 18, 21, 25, 30])

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('home')
  return publicPage('', { locale: await getLocale(), title: t('metaTitle'), description: t('metaDescription') })
}

export default function HomePage() {
  const t = useTranslations('home')
  const app = useTranslations('app')
  const khatma = useTranslations('khatma')
  const locale = useLocale()
  const juzs = JUZS.map((n) => {
    const [from, to] = partSurahs(partRange('juz', 1, n)).map((surah) => (locale === 'ar' ? surah.name : surah.tname)) as [string, string]
    return { n: digits(locale, n), range: t('juzRange', { n: digits(locale, n), from, to, same: from === to ? 'yes' : 'no' }) }
  })
  const about = {
    '@context': 'https://schema.org',
    '@type': locale === 'ar' ? ['WebSite', 'WebApplication'] : 'WebApplication',
    name: app('name'),
    // People also spell it this way when they search.
    alternateName: locale === 'ar' ? ['Khetma', 'khetma.app'] : ['ختمة', 'Khatma'],
    // Search engines take the site's name from its bare address.
    url: locale === 'ar' ? `${appUrl()}/` : `${appUrl()}/en`,
    description: t('metaDescription'),
    applicationCategory: 'LifestyleApplication',
    operatingSystem: 'Any',
    inLanguage: ['ar', 'en'],
    isAccessibleForFree: true,
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
  }
  return (
    <div className={styles.home}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(about).replace(/</g, '\\u003c') }} />
      <WindowShape />
      <header className={styles.top}>
        <Logo />
        <a href="#how">{t('navHow')}</a>
        <a href="#questions">{t('navQuestions')}</a>
        {publicListOn() && <Link href="/open" className={styles.wideOnly}>{t('navOpen')}</Link>}
        <Link href="/me">{app('mine')}</Link>
        <ThemeSwitch />
        <LanguageSwitch />
      </header>

      <main>
        <section className={styles.hero}>
          <div className={styles.intro}>
            <h1>{t('title')}</h1>
            <p className={styles.lead}>{t('lead')}</p>
          </div>
          <Start />
          {publicListOn() && <p className={styles.join}>{t('joinText')} <Link className="tap" href="/open">{t('joinLink')}</Link></p>}
          <WindowsWall hint={t('windowsHint')} label={t('windowsLabel')} juzs={juzs} />
        </section>

        <section id="how" className={styles.how}>
          <h2>{t('howTitle')}</h2>
          <ol>
            {STEPS.map((n) => (
              <li key={n}>
                <Window state="lit"><text x="33" y="68">{digits(locale, n)}</text></Window>
                <h3>{t(`step${n}`)}</h3>
                <p>{t(`step${n}Text`)}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className={styles.talk}>
          <div className={styles.box}>
            <div>
              <h2>{t('chatTitle')}</h2>
              <p className={styles.lead}>{t('chatText')}</p>
            </div>
            <div role="group" aria-label={t('chatLabel')} className={styles.chat}>
              <p className={styles.example}>{t('example')}</p>
              <div className={styles.mine}>
                {t('chatFirst')}
                <div className={styles.card}>
                  <strong>{khatma('for')} <TypedName sample={t('sampleName')} /></strong>
                  <div className={styles.cells}>
                    {JUZS.map((n) => <Window key={n} state={CLAIMED_IN_CHAT.has(n) ? 'lit' : 'open'} />)}
                  </div>
                  <small>{t('chatCount')}</small>
                </div>
              </div>
              {MESSAGES.map((n) => <div key={n} className={styles.message}><b>{t(`chatName${n}`)}</b>{t(`chatText${n}`)}</div>)}
            </div>
          </div>
        </section>

        <section className={styles.track}>
          <div className={styles.headline}>
            <h2>{t('boardTitle')}</h2>
            <p className={styles.lead}>{t('boardText')}</p>
          </div>
          <ol aria-label={t('boardLabel')} className={styles.board}>
            {READERS[locale].map((reader, i) => {
              const state = !reader ? 'open' : READING.has(i + 1) ? 'reading' : 'lit'
              return (
                <li key={i} data-state={state}>
                  <Window state={state} />
                  <b>{digits(locale, i + 1)}</b>
                  <span>{reader || t('available')}</span>
                </li>
              )
            })}
          </ol>
          <p className={styles.legend}>
            <span><Window state="lit" />{t('boardDone')}</span>
            <span><Window state="reading" />{t('boardReading')}</span>
            <span><Window state="open" />{t('boardOpen')}</span>
          </p>
        </section>

        <section className={styles.mushaf}>
          <div className={styles.leaf}>
            <div lang="ar" dir="rtl">
              <p className={styles.banner}>سورة {quran().surahs[0]!.name}</p>
              <p className={styles.quran}>
                {quran().verses.slice(0, 7).map((verse, i) => (
                  <span key={i}>{verse}{'\u00a0'}<span className={styles.ayah}>{`\u06dd${digits('ar', i + 1)}`}</span>{i === 0 ? <br /> : ' '}</span>
                ))}
              </p>
            </div>
            <a className="tap" href="https://tanzil.net" target="_blank" rel="noopener noreferrer">{t('mushafSource')}</a>
          </div>
          <div>
            <h2>{t('mushafTitle')}</h2>
            <ul className={styles.facts}>
              {FACTS.map((n) => <li key={n}><strong>{t(`fact${n}`)}</strong>{t(`fact${n}Text`)}</li>)}
            </ul>
          </div>
        </section>

        <section>
          <div className={styles.share}>
            <div>
              <h2>{t('shareTitle')}</h2>
              <p className={styles.lead}>{t('shareText')}</p>
            </div>
            <ReaderShare />
          </div>
        </section>

        <section className={styles.memory}>
          <div>
            <h2>{t('memoryTitle')}</h2>
            <p className={styles.lead}>{t('memoryText')}</p>
          </div>
          <div className={styles.person}>
            <strong><span>{t('for')}</span> <TypedName sample={t('sampleName')} /></strong>
            <p className={styles.dua}>{t('memoryDua')}</p>
            <div className={styles.lights}>{[1, 2, 3, 4].map((n) => <Window key={n} state="lit" />)}</div>
            <p>{t('memoryCount')}</p>
          </div>
        </section>

        <section id="questions" className={styles.questions}>
          <h2>{t('questionsTitle')}</h2>
          <div>
            {QUESTIONS.map((n) => (
              <details key={n} open={n === 1}>
                <summary>{t(`q${n}`)}</summary>
                <p>{t(`a${n}`)}</p>
              </details>
            ))}
          </div>
        </section>

        <section>
          <div className={styles.end}>
            <h2>{t('endTitle')}</h2>
            <p>{t('endText')}</p>
            <BackToName label={t('endStart')} />
            <div className={styles.row}>{JUZS.slice(0, 15).map((n) => <Window key={n} state="lit" />)}</div>
          </div>
        </section>
      </main>

      <footer className={styles.footer}>
        <a className="tap" href="https://tanzil.net" target="_blank" rel="noopener noreferrer">{t('mushafSource')}</a>
        <Link className="tap" href="/new">{t('endStart')}</Link>
        {publicListOn() && <Link className="tap" href="/open">{t('navOpen')}</Link>}
        <Link className="tap" href="/privacy">{t('privacy')}</Link>
        <Link className="tap" href="/about">{t('about')}</Link>
      </footer>
    </div>
  )
}
