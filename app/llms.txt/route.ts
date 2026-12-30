import { getTranslations } from 'next-intl/server'
import { appUrl } from '@/lib/server/env'

// APP_URL is only known when the app runs, not when it is built.
export const dynamic = 'force-dynamic'

const QUESTIONS = ['1', '2', '3', '4', '5', '6', '7'] as const

/** What the site is, for AI tools, in the words of its own pages. Names no khatma and nobody. See llmstxt.org. */
export async function GET() {
  const origin = appUrl()
  const part = async (locale: 'ar' | 'en') => {
    const [home, create, about, privacy] = await Promise.all(
      (['home', 'create', 'about', 'privacy'] as const).map((namespace) => getTranslations({ locale, namespace })),
    )
    const page = (path: string, title: string, text: string) => `- [${title}](${origin}/${locale}${path}): ${text}`
    return [
      `## ${locale === 'ar' ? 'الصفحات بالعربية' : 'Pages in English'}`,
      '',
      page('', home!('title'), home!('metaDescription')),
      page('/new', create!('metaTitle'), create!('metaDescription')),
      page('/about', about!('title'), about!('metaDescription')),
      page('/privacy', privacy!('title'), privacy!('metaDescription')),
      '',
      `## ${home!('questionsTitle')}`,
      '',
      ...QUESTIONS.flatMap((n) => [`### ${home!(`q${n}`)}`, '', home!(`a${n}`), '']),
    ].join('\n')
  }
  const [ar, en, summary] = await Promise.all([part('ar'), part('en'), getTranslations({ locale: 'en', namespace: 'home' })])
  const text = `# Khetma (ختمة)

> ${summary('metaDescription')}

Khatma pages carry the names of real families. They are not listed here and ask not to be indexed: please don't collect or repeat what is on them.

${en}
${ar}`
  return new Response(text, { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=3600' } })
}
