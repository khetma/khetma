import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import ar from '@/messages/ar.json'
import en from '@/messages/en.json'
import { calendarFile, remindAt } from '@/lib/calendar'
import { pageFromLink, pathFromLink } from '@/lib/share-link'
import { cleanText } from '@/lib/clean-text'
import { ayahSchema, createSchema, readerNameSchema, slugSchema } from '@/lib/schemas'
import { resolveAudioUrl } from '@/lib/server/audio'
import { settingsProblems, settingsWarnings } from '@/lib/server/check-env'
import { memo } from '@/lib/server/memo'
import { clientAddress } from '@/lib/server/rate-limit'
import { sharedPage, sitemapEntries } from '@/lib/server/seo'
import { newAttempt, packAttempt, readIdToken, safePath, sameState, unpackAttempt } from '@/lib/server/google'
import { seal, unseal } from '@/lib/server/seal'
import { hashSecret, isSecret, khatmaSecret, newSecret, newSlug } from '@/lib/server/tokens'

describe('text people type', () => {
  it('drops invisible and direction characters but keeps the joiners Arabic script needs', () => {
    expect(cleanText('  أحمد\u202e\u0000\n علي\u200b ')).toBe('أحمد علي')
    expect(cleanText('می\u200cروم')).toBe('می\u200cروم')
  })
  it('needs a real name', () => {
    for (const blank of ['\u202e \u200b', '\u200c', '\u200d\u200c', '\u3164', '\u115f', '.', '\ud800']) expect(readerNameSchema.safeParse(blank).success).toBe(false)
    expect(readerNameSchema.safeParse('أ'.repeat(41)).success).toBe(false)
    expect(readerNameSchema.parse(' منى ')).toBe('منى')
  })
  it('checks khatma settings', () => {
    const good = { name: 'محمود', gender: 'm', dua: '', split: 'juz', pagesPerPart: '1', holdMinutes: '2880', targetDate: '' }
    expect(createSchema.parse(good).targetDate).toBeNull()
    for (const bad of [{ holdMinutes: '5' }, { split: 'all' }, { pagesPerPart: '0' }, { targetDate: '2026-13-40' }, { targetDate: '0001-01-01' }, { targetDate: '2999-01-01' }, { name: ' ' }]) {
      expect(createSchema.safeParse({ ...good, ...bad }).success).toBe(false)
    }
  })
})

describe('sign-in with Google', () => {
  const token = (claims: object) => `x.${Buffer.from(JSON.stringify(claims)).toString('base64url')}.x`
  const good = { iss: 'https://accounts.google.com', aud: 'app', exp: 2000, nonce: 'n', email_verified: true, sub: '123', email: 'A@Example.com' }
  it('accepts only a fresh token, for this site, this attempt and a checked address', () => {
    expect(readIdToken(token(good), 'app', 'n', 1_000_000)).toEqual({ id: '123', email: 'a@example.com' })
    for (const bad of [{ iss: 'https://evil.example' }, { aud: 'other' }, { exp: 999 }, { nonce: 'm' }, { email_verified: false }, { email_verified: 'false' }, { sub: '' }, { email: undefined }])
      expect(readIdToken(token({ ...good, ...bad }), 'app', 'n', 1_000_000)).toBeNull()
    expect(readIdToken('nonsense', 'app', 'n')).toBeNull()
  })
  it('comes back only to a page of this site, and only with the state it left with', () => {
    expect(safePath('/en/k/abc234abc234/share')).toBe('/en/k/abc234abc234/share')
    for (const bad of ['https://evil.example', '//evil.example', '/ar//evil', '/ar/../x', '/ar/me?x=1', '/api/x', '/ar\\evil', '', null]) expect(safePath(bad)).toBe('/ar/me')
    const attempt = newAttempt('/en/me')
    expect(unpackAttempt(packAttempt(attempt))).toEqual(attempt)
    expect(unpackAttempt('a.b.c.d')).toBeNull()
    expect(sameState(attempt, attempt.state)).toBe(true)
    for (const bad of [null, '', 'short', newSecret(), attempt.nonce]) expect(sameState(attempt, bad)).toBe(false)
  })
})

describe('saved keys', () => {
  it('open only in their own place, unchanged, with the same AUTH_SECRET', () => {
    process.env.AUTH_SECRET = 'a'.repeat(40)
    const sealed = seal('secret', 'one')
    expect(sealed.includes('secret')).toBe(false)
    expect(unseal(sealed, 'one')).toBe('secret')
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    expect(unseal(sealed, 'two')).toBeUndefined()
    const changed = Buffer.from(sealed)
    changed[changed.length - 1]! ^= 1
    expect(unseal(changed, 'one')).toBeUndefined()
    process.env.AUTH_SECRET = 'b'.repeat(40)
    expect(unseal(sealed, 'one')).toBeUndefined()
    quiet.mockRestore()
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
    expect(pathFromLink(slug)).toBe(`/k/${slug}`)
    expect(pathFromLink(`https://khatma.example/ar/k/${slug}/share?x=1`)).toBe(`/k/${slug}`)
    expect(pathFromLink(`السلام عليكم\nhttps://khatma.example/ar/k/${slug}\nجزاكم الله خيرًا`)).toBe(`/k/${slug}`)
    // A private link keeps its key, or it would open nothing.
    for (const kind of ['manage', 'resume']) {
      const path = `/k/${slug}/${kind}#${newSecret()}`
      expect(pathFromLink(`https://khetma.app/ar${path}`)).toBe(path)
    }
  })
  it('finds the reported page in a whole email', () => {
    const slug = newSlug()
    expect(pageFromLink(`https://khetma.app/ar/m/${slug}\n\nهذه الصفحة مسيئة`)).toEqual({ kind: 'm', slug })
    expect(pageFromLink(`https://khetma.app/ar/k/${slug}/done`)).toEqual({ kind: 'k', slug })
    expect(pageFromLink(slug)).toEqual({ kind: undefined, slug })
    expect(pageFromLink('https://khetma.app/ar')).toBeNull()
  })
  it('refuses anything else', () => {
    for (const text of ['', 'hello', 'https://evil.example/', '/k/short', '//evil.example/k/../..']) expect(pathFromLink(text)).toBeNull()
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
    let allowed = true
    beforeEach(() => {
      vi.resetModules()
      allowed = true
      vi.doMock('@/lib/server/rate-limit', () => ({ siteWithinLimit: async () => allowed }))
      vi.stubEnv('QF_CLIENT_ID', 'id')
      vi.stubEnv('QF_CLIENT_SECRET', 'secret')
    })
    afterEach(() => {
      vi.unstubAllEnvs()
      vi.unstubAllGlobals()
      vi.useRealTimers()
      vi.doUnmock('@/lib/server/rate-limit')
    })
    it('leaves the API alone after a failure, when told to slow down, and past the shared limit', async () => {
      vi.useFakeTimers({ toFake: ['Date'], now: Date.now() })
      let calls = 0
      let status = 500
      vi.stubGlobal('fetch', async (url: string) => {
        if (url.endsWith('/oauth2/token')) return Response.json({ access_token: 'token', expires_in: 36_000 })
        calls++
        return new Response('{}', { status })
      })
      const { reciters } = await import('@/lib/server/audio')
      for (let i = 0; i < 3; i++) await expect(reciters('ar')).rejects.toThrow()
      expect(calls).toBe(1)
      vi.setSystemTime(Date.now() + 31_000)
      status = 429
      await expect(reciters('ar')).rejects.toThrow()
      // 429 is about the whole site, so nothing else is asked either.
      await expect(reciters('en')).rejects.toThrow()
      expect(calls).toBe(2)
      vi.setSystemTime(Date.now() + 61_000)
      allowed = false
      await expect(reciters('en')).rejects.toThrow('limit')
      expect(calls).toBe(2)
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
    it('uses the chosen reciter, and the usual one for a number that is not on the list', async () => {
      vi.stubGlobal('fetch', async (url: string) => {
        if (url.endsWith('/oauth2/token')) return Response.json({ access_token: 'token', expires_in: 3600 })
        const id = /recitations\/(\d+)\/by_page/.exec(url)?.[1]
        return id
          ? Response.json({ audio_files: [{ verse_key: '1:1', url: `${id}/001001.mp3` }] })
          : Response.json({ recitations: [{ id: 6, reciter_name: 'Husary', style: 'Murattal' }, { id: 7, reciter_name: 'Mishari' }] })
      })
      const { pageAudio, reciters } = await import('@/lib/server/audio')
      expect(await reciters('en')).toEqual([{ id: 7, name: 'Mishari', style: '' }, { id: 6, name: 'Husary', style: 'murattal' }])
      expect(await pageAudio(1, 'en', 6)).toMatchObject({ reciter: 'Husary', files: [{ url: 'https://verses.quran.foundation/6/001001.mp3' }] })
      expect(await pageAudio(1, 'en', 999)).toMatchObject({ reciter: 'Mishari', files: [{ url: 'https://verses.quran.foundation/7/001001.mp3' }] })
    })
    it('gives a meaning as plain words, with its book', async () => {
      vi.stubGlobal('fetch', async (url: string) => {
        if (url.endsWith('/oauth2/token')) return Response.json({ access_token: 'token', expires_in: 3600 })
        if (url.includes('/resources/tafsirs')) return Response.json({ tafsirs: [{ id: 926, name: 'Jalalayn', language_name: 'arabic' }, { id: 16, name: 'Muyassar', language_name: 'arabic', translated_name: { name: 'الميسر' } }] })
        return Response.json({ tafsirs: url.endsWith('/16?verse_key=2:2') ? [{ text: '<p>أول<sup foot_note="1">1</sup> &amp; ثان</p><script>x</script>' }] : [] })
      })
      const { meaning } = await import('@/lib/server/meaning')
      expect(await meaning('2:2', 'ar')).toEqual({ text: 'أول & ثان\nx', source: 'الميسر' })
      expect(await meaning('2:3', 'ar')).toBeNull()
    })
  })
})

describe('an ayah in an address', () => {
  it('has a surah and a number', () => {
    for (const key of ['1:1', '2:286', '114:6']) expect(ayahSchema.safeParse(key).success).toBe(true)
    for (const key of ['0:1', '115:1', '2:0', '2', '2:1/../x', '2:1&a=b', '2:1\n']) expect(ayahSchema.safeParse(key).success).toBe(false)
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
    expect(sent).toEqual([JSON.stringify({ content: 'Khetma error in render /x: down', allowed_mentions: { parse: [] } })])
    vi.setSystemTime(Date.now() + 11 * 60_000)
    await sendAlert(new Error('still down'), 'render /x')
    expect(sent[1]).toContain('1 more')
    // One problem does not hide another, and a stranger's nonsense hides none.
    await sendAlert(new SyntaxError('Unexpected token'), 'route /y')
    await sendAlert(new Error('Invalid Server Actions request.'), 'action /y')
    await sendAlert(new Error('database gone'), 'route /y')
    expect(sent).toHaveLength(3)
    vi.stubEnv('ALERT_WEBHOOK_URL', 'https://hooks.slack.com/services/x')
    await sendAlert(new Error('<!channel> & more'), 'route /z')
    expect(sent[3]).toContain('&lt;!channel&gt; &amp; more')
  })
})

describe('settings', () => {
  const good = { DATABASE_URL: 'postgres://x', APP_URL: 'https://khetma.app' }
  it('wants all of sign-in or none of it, and sign-in before an administrator', () => {
    const google = { GOOGLE_CLIENT_ID: 'a', GOOGLE_CLIENT_SECRET: 'b', AUTH_SECRET: 'c'.repeat(44) }
    expect(settingsProblems({ ...good, ...google, ADMIN_EMAILS: 'a@example.com' })).toEqual([])
    for (const bad of [{ ...google, AUTH_SECRET: '' }, { ...google, AUTH_SECRET: 'short' }, { GOOGLE_CLIENT_ID: 'a' }, { ADMIN_EMAILS: 'a@example.com' }])
      expect(settingsProblems({ ...good, ...bad })).toHaveLength(1)
  })
  it('accept a real address, and localhost for trying things out', () => {
    for (const APP_URL of ['https://khetma.app', 'https://khetma.app/', 'http://localhost:3000']) expect(settingsProblems({ ...good, APP_URL })).toEqual([])
  })
  it('refuse what would break links, cookies or recitation', () => {
    for (const APP_URL of [undefined, '', 'khetma.app', 'http://khetma.app', 'https://khetma.app/ar']) expect(settingsProblems({ ...good, APP_URL })).toHaveLength(1)
    expect(settingsProblems({ ...good, DATABASE_URL: ' ' })).toHaveLength(1)
    for (const bad of [{ QF_CLIENT_ID: 'x' }, { QF_ENV: 'live' }, { TRUSTED_PROXY_HOPS: 'two' }, { TRUSTED_PROXY_HOPS: '0' }, { CONTACT_EMAIL: 'me' }, { ALERT_WEBHOOK_URL: 'hooks.slack.com/x' }])
      expect(settingsProblems({ ...good, ...bad })).toHaveLength(1)
    expect(settingsWarnings({ ...good, TRUSTED_PROXY_HOPS: '2', CONTACT_EMAIL: 'a@example.com' })).toEqual([])
    expect(settingsWarnings({ APP_URL: 'http://localhost:3000' })).toHaveLength(3)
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
    expect(entries.map((entry) => entry.url)).toEqual(['', '/new', '/about', '/privacy'].flatMap((path) => [`https://khatma.example/ar${path}`, `https://khatma.example/en${path}`]))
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

describe('files for robots', () => {
  it('names a way to report a security problem, which has not expired', async () => {
    const { GET } = await import('@/app/.well-known/security.txt/route')
    const text = await GET().text()
    expect(text).toMatch(/^Contact: https:/)
    const left = Date.parse(/^Expires: (.+)$/m.exec(text)![1]!) - Date.now()
    expect(left).toBeGreaterThan(0)
    expect(left).toBeLessThan(365 * 24 * 60 * 60_000)
  })
})
