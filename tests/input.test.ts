import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import ar from '@/messages/ar.json'
import en from '@/messages/en.json'
import { calendarFile, remindAt } from '@/lib/calendar'
import { slugFromLink } from '@/lib/share-link'
import { cleanText, createSchema, readerNameSchema, slugSchema } from '@/lib/schemas'
import { resolveAudioUrl } from '@/lib/server/audio'
import { settingsProblems } from '@/lib/server/check-env'
import { memo } from '@/lib/server/memo'
import { clientAddress } from '@/lib/server/rate-limit'
import { sharedPage, sitemapEntries } from '@/lib/server/seo'
import { hashSecret, isSecret, khatmaSecret, newSecret, newSlug } from '@/lib/server/tokens'

describe('text people type', () => {
  it('drops invisible and direction characters but keeps the joiners Arabic script needs', () => {
    expect(cleanText('  أحمد\u202e\u0000\n علي\u200b ')).toBe('أحمد علي')
    expect(cleanText('می\u200cروم')).toBe('می\u200cروم')
  })
  it('needs a real name', () => {
    expect(readerNameSchema.safeParse('\u202e \u200b').success).toBe(false)
    expect(readerNameSchema.safeParse('أ'.repeat(41)).success).toBe(false)
    expect(readerNameSchema.parse(' منى ')).toBe('منى')
  })
  it('checks khatma settings', () => {
    const good = { name: 'محمود', gender: 'm', dua: '', split: 'juz', pagesPerPart: '1', holdMinutes: '2880', targetDate: '' }
    expect(createSchema.parse(good).targetDate).toBeNull()
    for (const bad of [{ holdMinutes: '5' }, { split: 'all' }, { pagesPerPart: '0' }, { targetDate: '2026-13-40' }, { name: ' ' }]) {
      expect(createSchema.safeParse({ ...good, ...bad }).success).toBe(false)
    }
  })
})

describe('reader keys', () => {
  it('are different in every khatma, always the same in one, and give the browser secret away in none', () => {
    const [browser, a, b] = [newSecret(), newSlug(), newSlug()]
    expect(khatmaSecret(browser, a)).toBe(khatmaSecret(browser, a))
    expect(isSecret(khatmaSecret(browser, a))).toBe(true)
    expect(new Set([browser, khatmaSecret(browser, a), khatmaSecret(browser, b), khatmaSecret(newSecret(), a), hashSecret(browser).toString('base64url')]).size).toBe(5)
  })
})

describe('khatma links', () => {
  it('finds the id in a link, a whole message, or on its own', () => {
    const slug = newSlug()
    expect(slugSchema.parse(slug)).toBe(slug)
    expect(slugFromLink(slug)).toBe(slug)
    expect(slugFromLink(`https://khatma.example/ar/k/${slug}/share?x=1`)).toBe(slug)
    expect(slugFromLink(`السلام عليكم\nhttps://khatma.example/ar/k/${slug}\nجزاكم الله خيرًا`)).toBe(slug)
  })
  it('refuses anything else', () => {
    for (const text of ['', 'hello', 'https://evil.example/', '/k/short', '//evil.example/k/../..']) expect(slugFromLink(text)).toBeNull()
  })
})

describe('visitor address', () => {
  it('ignores entries the visitor can forge', () => {
    expect(clientAddress('6.6.6.6, 1.2.3.4', 1)).toBe('1.2.3.4')
    expect(clientAddress('6.6.6.6, 1.2.3.4, 10.0.0.1', 2)).toBe('1.2.3.4')
    expect(clientAddress(null, 1)).toBe('unknown')
  })
  it('counts one IPv6 network as one visitor', () => {
    expect(clientAddress('2001:db8:1:2:aaaa::1', 1)).toBe('2001:db8:1:2::/64')
    expect(clientAddress('2001:0DB8:0001:2:9:8:7:6', 1)).toBe('2001:db8:1:2::/64')
    expect(clientAddress('2001:db8::1', 1)).toBe('2001:db8:0:0::/64')
    expect(clientAddress('::ffff:1.2.3.4', 1)).toBe('::ffff:1.2.3.4')
  })
})

describe('recitation', () => {
  it('only ever plays from Quran Foundation hosts, over https', () => {
    expect(resolveAudioUrl('Alafasy/mp3/067001.mp3')).toBe('https://verses.quran.foundation/Alafasy/mp3/067001.mp3')
    expect(resolveAudioUrl('//mirrors.quranicaudio.com/a.mp3')).toBe('https://mirrors.quranicaudio.com/a.mp3')
    for (const url of ['https://evil.example/a.mp3', 'javascript:alert(1)', 'data:audio/mp3,x', '//evil.example/a.mp3']) {
      expect(resolveAudioUrl(url)).toBeNull()
    }
  })

  describe('with a stand-in for the API', () => {
    beforeEach(() => {
      vi.stubEnv('QF_CLIENT_ID', 'id')
      vi.stubEnv('QF_CLIENT_SECRET', 'secret')
    })
    afterEach(() => {
      vi.unstubAllEnvs()
      vi.unstubAllGlobals()
    })
    it('signs in, reads the page, names the reciter and drops unknown hosts', async () => {
      const calls: string[] = []
      vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
        calls.push(url)
        if (url.endsWith('/oauth2/token')) return Response.json({ access_token: 'token', expires_in: 3600 })
        expect(init.headers).toMatchObject({ 'x-auth-token': 'token', 'x-client-id': 'id' })
        return url.includes('/by_page/562')
          ? Response.json({ audio_files: [{ verse_key: '67:1', url: 'A/067001.mp3' }, { verse_key: '67:2', url: 'https://evil.example/x.mp3' }] })
          : Response.json({ recitations: [{ id: 7, reciter_name: 'Mishari', translated_name: { name: 'مشاري' } }] })
      })
      const { pageAudio } = await import('@/lib/server/audio')
      const result = await pageAudio(562, 'ar')
      expect(result).toEqual({ reciter: 'مشاري', files: [{ key: '67:1', url: 'https://verses.quran.foundation/A/067001.mp3' }] })
      const before = calls.length
      await pageAudio(562, 'ar')
      expect(calls.length).toBe(before)
    })
  })
})

describe('calendar reminder', () => {
  const now = new Date('2027-01-10T12:00:00Z')
  it('comes before the claim ends, however little time is left', () => {
    expect(remindAt(now, 2880).toISOString()).toBe('2027-01-12T06:00:00.000Z')
    expect(remindAt(now, 60).toISOString()).toBe('2027-01-10T12:30:00.000Z')
  })
  it('keeps a name from adding lines of its own, and lines short', () => {
    const file = calendarFile({ uid: 'a@b', at: now, now, title: `محمود; عبد, الرحمن\nBEGIN:VEVENT ${'أ'.repeat(80)}`, text: 'x', url: 'https://khatma.example/' })
    const lines = file.split('\r\n')
    expect(lines.filter((line) => line === 'BEGIN:VEVENT')).toHaveLength(1)
    expect(Math.max(...lines.map((line) => Buffer.byteLength(line)))).toBeLessThanOrEqual(75)
    expect(file.replaceAll('\r\n ', '')).toContain('SUMMARY:محمود\\; عبد\\, الرحمن\\nBEGIN:VEVENT')
    expect(file).toContain('DTSTART:20270110T120000Z')
  })
})

describe('alerts', () => {
  afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.useRealTimers() })
  it('go to the webhook once in a while, not for every error', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: Date.now() })
    const sent: string[] = []
    vi.stubGlobal('fetch', async (_url: string, init: RequestInit) => { sent.push(String(init.body)); return new Response() })
    const { sendAlert } = await import('@/lib/server/alerts')
    await sendAlert(new Error('no webhook'), 'render /x')
    vi.stubEnv('ALERT_WEBHOOK_URL', 'https://discord.com/api/webhooks/1/x')
    await sendAlert(new Error('down'), 'render /x')
    await sendAlert(new Error('down'), 'render /x')
    expect(sent).toEqual([JSON.stringify({ content: 'Khetma error in render /x: down' })])
    vi.setSystemTime(Date.now() + 11 * 60_000)
    await sendAlert(new Error('still down'), 'render /x')
    expect(sent[1]).toContain('1 more')
  })
})

describe('settings', () => {
  const good = { DATABASE_URL: 'postgres://x', APP_URL: 'https://khetma.app' }
  it('accept a real address, and localhost for trying things out', () => {
    for (const APP_URL of ['https://khetma.app', 'https://khetma.app/', 'http://localhost:3000']) expect(settingsProblems({ ...good, APP_URL })).toEqual([])
  })
  it('refuse what would break links, cookies or recitation', () => {
    for (const APP_URL of [undefined, '', 'khetma.app', 'http://khetma.app', 'https://khetma.app/ar']) expect(settingsProblems({ ...good, APP_URL })).toHaveLength(1)
    expect(settingsProblems({ ...good, DATABASE_URL: ' ' })).toHaveLength(1)
    expect(settingsProblems({ ...good, QF_CLIENT_ID: 'x' })).toHaveLength(1)
  })
})

describe('memo', () => {
  it('shares one load, forgets failures and stays small', async () => {
    const cache = memo<number>(2)
    let loads = 0
    const load = async () => ++loads
    expect(await Promise.all([cache.get('a', 1000, load), cache.get('a', 1000, load), cache.get('a', 1000, load)])).toEqual([1, 1, 1])
    await expect(cache.get('b', 1000, async () => { throw new Error('down') })).rejects.toThrow('down')
    expect(await cache.get('b', 1000, load)).toBe(2)
    await cache.get('c', 1000, load)
    expect(await cache.get('a', 1000, load)).toBe(4)
  })
})

describe('search engines', () => {
  it('list every public page in both languages, pointing at each other', () => {
    const entries = sitemapEntries('https://khatma.example')
    expect(entries.map((entry) => entry.url)).toEqual(['', '/new', '/about'].flatMap((path) => [`https://khatma.example/ar${path}`, `https://khatma.example/en${path}`]))
    expect(entries[0]!.alternates.languages).toEqual({ ar: 'https://khatma.example/ar', en: 'https://khatma.example/en', 'x-default': 'https://khatma.example/ar' })
  })
  it('never list a private page', () => {
    expect(sharedPage({ locale: 'ar', title: 'محمود', description: '' }).robots).toMatchObject({ index: false, follow: false })
  })
})

describe('translations', () => {
  const keys = (value: object, prefix = ''): string[] =>
    Object.entries(value).flatMap(([key, item]) => (typeof item === 'string' ? [`${prefix}${key}`] : keys(item, `${prefix}${key}.`)))
  it('cover the same messages in both languages', () => {
    expect(keys(en).sort()).toEqual(keys(ar).sort())
  })
})
