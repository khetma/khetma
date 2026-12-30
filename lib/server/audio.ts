import 'server-only'
import { z } from 'zod'
import { AUDIO_HOSTS } from '@/lib/security/csp'
import { memo } from './memo'
import { siteWithinLimit } from './rate-limit'

/**
 * Recitation links and meanings from the Quran Foundation Content API. Their terms: credit them, the
 * reciter and the book, never rehost the recordings, and keep API data for less than a week. So the
 * browser streams straight from their hosts, and links and meanings are remembered for a day at most.
 */
const HOSTS = {
  production: { auth: 'https://oauth2.quran.foundation', api: 'https://apis.quran.foundation' },
  prelive: { auth: 'https://prelive-oauth2.quran.foundation', api: 'https://apis-prelive.quran.foundation' },
}
const DAY = 24 * 60 * 60 * 1000

export type Reciter = { id: number; name: string; style: string }
export type PageAudio = { reciter: string; files: { key: string; url: string }[] }

const tokenSchema = z.object({ access_token: z.string().min(1), expires_in: z.number().positive() })
const filesSchema = z.object({ audio_files: z.array(z.object({ verse_key: z.string(), url: z.string() })) })
const recitersSchema = z.object({
  recitations: z.array(z.object({ id: z.number(), reciter_name: z.string(), style: z.string().nullish(), translated_name: z.object({ name: z.string() }).optional() })),
})

const tokens = memo<z.infer<typeof tokenSchema>>(1)
// Links for 604 pages and a dozen reciters, and meanings of 6236 ayahs in two languages: the most used ones fit.
const answers = memo<unknown>(4000)

const recitationId = () => Number.parseInt(process.env.QF_RECITATION_ID ?? '', 10) || 7
const hosts = () => HOSTS[process.env.QF_ENV === 'prelive' ? 'prelive' : 'production']
/** Whether the Quran Foundation keys are set. Reciting and meanings both need them. */
export const audioEnabled = () => Boolean(process.env.QF_CLIENT_ID && process.env.QF_CLIENT_SECRET)

async function signIn() {
  const basic = Buffer.from(`${process.env.QF_CLIENT_ID}:${process.env.QF_CLIENT_SECRET}`).toString('base64')
  const response = await fetch(`${hosts().auth}/oauth2/token`, {
    method: 'POST',
    headers: { Authorization: `Basic ${basic}`, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'client_credentials',
      scope: process.env.QF_SCOPE || 'content.audio.read content.metadata.read content.tafsirs.read content.translations.read',
    }),
    cache: 'no-store',
    signal: AbortSignal.timeout(8000),
  })
  if (!response.ok) throw new Error(`Quran Foundation sign-in failed (${response.status})`)
  return tokenSchema.parse(await response.json())
}

const accessToken = async () =>
  (await tokens.get('token', (token) => (token.expires_in - 60) * 1000, signIn)).access_token

// They allow 300 requests a minute for the whole site. Past that nobody could listen.
const PER_MINUTE = 250
/** A request that failed is not tried again for this long, however many people ask. */
const REST_MS = 30_000
const failed = new Map<string, number>()
let pausedUntil = 0

async function request<T>(path: string, schema: z.ZodType<T>): Promise<T> {
  if (Date.now() < Math.max(pausedUntil, failed.get(path) ?? 0)) throw new Error('Quran Foundation is resting after a failure')
  if (!(await siteWithinLimit('quran-foundation', PER_MINUTE))) throw new Error('Quran Foundation limit reached for this minute')
  try {
    return await send(path, schema, true)
  } catch (error) {
    if (failed.size > 1000) failed.clear()
    failed.set(path, Date.now() + REST_MS)
    throw error
  }
}

async function send<T>(path: string, schema: z.ZodType<T>, again: boolean): Promise<T> {
  const response = await fetch(`${hosts().api}/content/api/v4${path}`, {
    headers: { 'x-auth-token': await accessToken(), 'x-client-id': process.env.QF_CLIENT_ID! },
    cache: 'no-store',
    signal: AbortSignal.timeout(8000),
  })
  if (response.status === 429) pausedUntil = Date.now() + 60_000
  if (response.status === 401) {
    tokens.forget('token')
    if (again) return send(path, schema, false)
  }
  if (!response.ok) throw new Error(`Quran Foundation request failed (${response.status})`)
  return schema.parse(await response.json())
}

export const get = <T>(path: string, schema: z.ZodType<T>) =>
  answers.get(path, DAY, () => request(path, schema)) as Promise<T>

/** Absolute https link on a known host, or null. Rules are in the API's own description. */
export function resolveAudioUrl(url: string): string | null {
  try {
    const resolved = new URL(url, 'https://verses.quran.foundation/')
    if (resolved.protocol === 'http:') resolved.protocol = 'https:'
    return resolved.protocol === 'https:' && AUDIO_HOSTS.includes(resolved.hostname) ? resolved.toString() : null
  } catch {
    return null
  }
}

/** Everyone who can be chosen, with the usual reciter first. */
export async function reciters(locale: 'ar' | 'en'): Promise<Reciter[]> {
  const { recitations } = await get(`/resources/recitations?language=${locale}`, recitersSchema)
  return recitations
    .map((item) => ({ id: item.id, name: item.translated_name?.name ?? item.reciter_name, style: item.style?.toLowerCase() ?? '' }))
    .sort((a, b) => Number(b.id === recitationId()) - Number(a.id === recitationId()) || a.name.localeCompare(b.name, locale))
}

/** `wanted` comes from the visitor. One that isn't on the list gets the usual reciter. */
export async function pageAudio(page: number, locale: 'ar' | 'en', wanted?: number): Promise<PageAudio> {
  const list = await reciters(locale)
  const reciter = list.find((item) => item.id === wanted) ?? list.find((item) => item.id === recitationId())
  const { audio_files } = await get(`/recitations/${reciter?.id ?? recitationId()}/by_page/${page}?per_page=50`, filesSchema)
  return {
    reciter: reciter?.name ?? '',
    files: audio_files.flatMap((file) => {
      const url = resolveAudioUrl(file.url)
      return url ? [{ key: file.verse_key, url }] : []
    }),
  }
}
