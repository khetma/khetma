import 'server-only'
import { cookies } from 'next/headers'
import { appUrl } from './env'
import { isSecret, newSecret } from './tokens'

/**
 * There are no accounts. Two kinds of secret cookie say who somebody is:
 *  - kh_reader: one per browser, proves which parts it holds
 *  - kh_org_{slug}: held by whoever created that khatma
 */
const READER = 'kh_reader'
const NAME = 'kh_name'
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

export const readerSecret = () => readSecret(READER)
export const organizerKey = (slug: string) => readSecret(organizerCookie(slug))
export const readerName = async () => (await cookies()).get(NAME)?.value ?? ''

export async function ensureReader(name: string): Promise<string> {
  const jar = await cookies()
  const secret = (await readerSecret()) ?? newSecret()
  jar.set(READER, secret, options())
  jar.set(NAME, name, options())
  return secret
}

export async function rememberOrganizer(slug: string, key: string) {
  ;(await cookies()).set(organizerCookie(slug), key, options())
}
