import 'server-only'
import { cookies } from 'next/headers'
import { appUrl } from './env'
import { isSecret, khatmaSecret, newSecret } from './tokens'

/**
 * There are no accounts. Secret cookies say who somebody is:
 *  - kh_reader: one per browser. A key for each khatma is made from it, which proves the parts it holds
 *  - kh_read_{slug}: a key brought from another browser, used in place of the browser's own
 *  - kh_org_{slug}: held by whoever created that khatma
 */
const READER = 'kh_reader'
const NAME = 'kh_name'
const broughtCookie = (slug: string) => `kh_read_${slug}`
const organizerCookie = (slug: string) => `kh_org_${slug}`

const options = () => ({
  httpOnly: true,
  sameSite: 'lax' as const,
  secure: appUrl().startsWith('https://'),
  path: '/',
  maxAge: 60 * 60 * 24 * 365,
})

const readSecret = async (name: string) => {
  const value = (await cookies()).get(name)?.value
  return isSecret(value) ? value : undefined
}

/** The key that proves which parts of this khatma are the visitor's. */
export async function readerSecret(slug: string): Promise<string | undefined> {
  const brought = await readSecret(broughtCookie(slug))
  if (brought) return brought
  const own = await readSecret(READER)
  return own && khatmaSecret(own, slug)
}
export const organizerKey = (slug: string) => readSecret(organizerCookie(slug))
export const readerName = async () => (await cookies()).get(NAME)?.value ?? ''

export async function ensureReader(slug: string, name: string): Promise<string> {
  const jar = await cookies()
  const own = (await readSecret(READER)) ?? newSecret()
  jar.set(READER, own, options())
  jar.set(NAME, name, options())
  return (await readSecret(broughtCookie(slug))) ?? khatmaSecret(own, slug)
}

/** Lets this browser act as a reader who started in another one, in this khatma only. */
export async function rememberReader(slug: string, key: string, name: string | null) {
  const jar = await cookies()
  jar.set(broughtCookie(slug), key, options())
  if (name) jar.set(NAME, name, options())
}

export async function rememberOrganizer(slug: string, key: string) {
  ;(await cookies()).set(organizerCookie(slug), key, options())
}
