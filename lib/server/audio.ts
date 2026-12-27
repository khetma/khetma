import 'server-only'
import { z } from 'zod'
import { AUDIO_HOSTS } from '@/lib/security/csp'
import { memo } from './memo'

/**
 * Recitation links from the Quran Foundation Content API. Their terms: credit them and the
 * reciter, never rehost the recordings, and keep API data for less than a week. So the browser
 * streams straight from their hosts, and only the list of links is remembered, for a day.
 */
const HOSTS = {
  production: { auth: 'https://oauth2.quran.foundation', api: 'https://apis.quran.foundation' },
  prelive: { auth: 'https://prelive-oauth2.quran.foundation', api: 'https://apis-prelive.quran.foundation' },
}
const DAY = 24 * 60 * 60 * 1000

export type PageAudio = { reciter: string; files: { key: string; url: string }[] }

const tokenSchema = z.object({ access_token: z.string().min(1), expires_in: z.number().positive() })
const filesSchema = z.object({ audio_files: z.array(z.object({ verse_key: z.string(), url: z.string() })) })
const recitersSchema = z.object({
  recitations: z.array(z.object({ id: z.number(), reciter_name: z.string(), translated_name: z.object({ name: z.string() }).optional() })),
})

const tokens = memo<z.infer<typeof tokenSchema>>(1)
// 604 pages and the list of reciters in two languages.
const answers = memo<unknown>(700)

const recitationId = () => Number.parseInt(process.env.QF_RECITATION_ID ?? '', 10) || 7
const hosts = () => HOSTS[process.env.QF_ENV === 'prelive' ? 'prelive' : 'production']
export const audioEnabled = () => Boolean(process.env.QF_CLIENT_ID && process.env.QF_CLIENT_SECRET)

async function signIn() {
  const basic = Buffer.from(`${process.env.QF_CLIENT_ID}:${process.env.QF_CLIENT_SECRET}`).toString('base64')
  const response = await fetch(`${hosts().auth}/oauth2/token`, {
    method: 'POST',
    headers: { Authorization: `Basic ${basic}`, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'client_credentials',
      scope: process.env.QF_SCOPE || 'content.audio.read content.metadata.read',
    }),
    cache: 'no-store',
    signal: AbortSignal.timeout(8000),
  })
  if (!response.ok) throw new Error(`Quran Foundation sign-in failed (${response.status})`)
  return tokenSchema.parse(await response.json())
}

const accessToken = async () =>
  (await tokens.get('token', (token) => (token.expires_in - 60) * 1000, signIn)).access_token

async function request<T>(path: string, schema: z.ZodType<T>): Promise<T> {
  const response = await fetch(`${hosts().api}/content/api/v4${path}`, {
    headers: { 'x-auth-token': await accessToken(), 'x-client-id': process.env.QF_CLIENT_ID! },
    cache: 'no-store',
    signal: AbortSignal.timeout(8000),
  })
  if (response.status === 401) tokens.forget('token')
  if (!response.ok) throw new Error(`Quran Foundation request failed (${response.status})`)
  return schema.parse(await response.json())
}

const get = <T>(path: string, schema: z.ZodType<T>) => answers.get(path, DAY, () => request(path, schema)) as Promise<T>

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

export async function pageAudio(page: number, locale: 'ar' | 'en'): Promise<PageAudio> {
  const id = recitationId()
  const [{ audio_files }, { recitations }] = await Promise.all([
    get(`/recitations/${id}/by_page/${page}?per_page=50`, filesSchema),
    get(`/resources/recitations?language=${locale}`, recitersSchema),
  ])
  const reciter = recitations.find((item) => item.id === id)
  return {
    reciter: reciter?.translated_name?.name ?? reciter?.reciter_name ?? '',
    files: audio_files.flatMap((file) => {
      const url = resolveAudioUrl(file.url)
      return url ? [{ key: file.verse_key, url }] : []
    }),
  }
}
