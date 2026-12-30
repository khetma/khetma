import 'server-only'
import { cookies } from 'next/headers'
import { cache } from 'react'
import { slugSchema } from '@/lib/schemas'
import { type Account, accountOf, allSavedKeys, closeSession, importKeys, type Keys, openSession, savedKeys, saveKeys, SESSION_DAYS } from './account.service'
import { appUrl, isAdminEmail, signInOn } from './env'
import { isSecret, khatmaSecret, newSecret } from './tokens'

/**
 * Nobody needs an account. Secret cookies say who somebody is:
 *  - kh_reader: one per browser. A key for each khatma is made from it, which proves the parts it holds
 *  - kh_list: the khatmas this browser claimed in, for the "My khatmas" page
 *  - kh_read_{slug}: a key brought from another browser, used in place of the browser's own
 *  - kh_org_{slug}: held by whoever created that khatma
 *  - kh_session: signed in. The keys are then kept in the account, not in cookies, so signing out
 *    leaves nothing behind on a shared computer
 */
export const READER = 'kh_reader'
const NAME = 'kh_name'
const LIST = 'kh_list'
const SESSION = 'kh_session'
const BROUGHT = 'kh_read_'
const ORGANIZER = 'kh_org_'
/** Khatmas shown on one page, and kept in cookies: all of them travel with every request. */
export const MY_LIMIT = 40

const options = (days = 365) => ({
  httpOnly: true,
  sameSite: 'lax' as const,
  secure: appUrl().startsWith('https://'),
  path: '/',
  maxAge: 60 * 60 * 24 * days,
})

/** Holds a sign-in while the visitor is at Google. */
export const ATTEMPT = 'kh_signin'
export const attemptOptions = () => ({ ...options(), path: '/api/auth', maxAge: 600 })

const readSecret = async (name: string) => {
  const value = (await cookies()).get(name)?.value
  return isSecret(value) ? value : undefined
}

export const currentAccount = cache(async (): Promise<Account | null> => {
  const token = signInOn() ? await readSecret(SESSION) : undefined
  return token ? accountOf(token) : null
})
export async function isAdmin(): Promise<boolean> {
  const account = await currentAccount()
  return account !== null && isAdminEmail(account.email)
}

const saved = cache(async (slug: string): Promise<Keys | null> => {
  const account = await currentAccount()
  return account && savedKeys(account.id, slug)
})

/** The key that proves which parts of this khatma are the visitor's. */
export async function readerSecret(slug: string): Promise<string | undefined> {
  const key = (await saved(slug))?.reader ?? (await readSecret(BROUGHT + slug))
  if (key) return key
  const own = await readSecret(READER)
  return own && khatmaSecret(own, slug)
}
export const organizerKey = async (slug: string) => (await saved(slug))?.organizer ?? (await readSecret(ORGANIZER + slug))
export const readerName = async () => (await cookies()).get(NAME)?.value ?? ''
export const rememberName = async (name: string) => void (await cookies()).set(NAME, name, options())

const listed = async () => ((await cookies()).get(LIST)?.value ?? '').split('.').filter((slug) => slugSchema.safeParse(slug).success)

export async function ensureReader(slug: string, name: string): Promise<string> {
  const jar = await cookies()
  jar.set(NAME, name, options())
  const key = await readerSecret(slug)
  const account = await currentAccount()
  if (account) {
    if (key) return key
    // Two tabs can get here together. Both have to use the key that was saved first.
    await saveKeys(account.id, { slug, reader: newSecret() }, true)
    return (await savedKeys(account.id, slug))!.reader!
  }
  jar.set(LIST, [slug, ...(await listed()).filter((other) => other !== slug)].slice(0, MY_LIMIT).join('.'), options())
  const own = (await readSecret(READER)) ?? newSecret()
  jar.set(READER, own, options())
  return key ?? khatmaSecret(own, slug)
}

/** Lets this browser act as a reader who started in another one, in this khatma only. */
export async function rememberReader(slug: string, key: string, name: string | null) {
  const jar = await cookies()
  if (name) jar.set(NAME, name, options())
  const account = await currentAccount()
  if (account) await saveKeys(account.id, { slug, reader: key })
  else jar.set(BROUGHT + slug, key, options())
}

export async function rememberOrganizer(slug: string, key: string) {
  const account = await currentAccount()
  if (account) await saveKeys(account.id, { slug, organizer: key })
  else (await cookies()).set(ORGANIZER + slug, key, options())
}

/** Every key in this browser's own cookies. */
async function browserKeys(): Promise<Keys[]> {
  const keys = new Map<string, Keys>()
  const entry = (slug: string) => keys.get(slug) ?? keys.set(slug, { slug }).get(slug)!
  const own = await readSecret(READER)
  if (own) for (const slug of await listed()) entry(slug).reader = khatmaSecret(own, slug)
  for (const { name, value } of (await cookies()).getAll()) {
    const [kind, slug] = name.startsWith(BROUGHT) ? (['reader', name.slice(BROUGHT.length)] as const) : name.startsWith(ORGANIZER) ? (['organizer', name.slice(ORGANIZER.length)] as const) : []
    if (kind && isSecret(value) && slugSchema.safeParse(slug).success) entry(slug)[kind] = value
  }
  return [...keys.values()]
}

/** Keys of the khatmas this visitor created or reads in, from the account or from this browser. */
export async function myKeys(): Promise<Keys[]> {
  const account = await currentAccount()
  return account ? allSavedKeys(account.id, MY_LIMIT) : (await browserKeys()).slice(-MY_LIMIT * 2)
}

/** Signs this browser in. What it held moves into the account. */
export async function signIn(google: { id: string; email: string }) {
  const jar = await cookies()
  const { account, token } = await openSession(google)
  await importKeys(account.id, await browserKeys())
  for (const { name } of jar.getAll()) {
    if (name === READER || name === LIST || name.startsWith(BROUGHT) || name.startsWith(ORGANIZER)) jar.delete(name)
  }
  jar.set(SESSION, token, options(SESSION_DAYS))
}

export async function signOut() {
  const token = await readSecret(SESSION)
  if (token) await closeSession(token)
  const jar = await cookies()
  jar.delete(SESSION)
  jar.delete(NAME)
}

/** Puts the account's keys back into cookies, so that deleting it locks nobody out of their khatmas. */
export async function leaveAccount() {
  const jar = await cookies()
  for (const { slug, reader, organizer } of await myKeys()) {
    if (reader) jar.set(BROUGHT + slug, reader, options())
    if (organizer) jar.set(ORGANIZER + slug, organizer, options())
  }
  jar.delete(SESSION)
}
