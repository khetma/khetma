import 'server-only'
import { contactPattern } from './check-env'

/** Where people can write to whoever runs this site. Without it the contact and report links are hidden. */
export function contactEmail(): string | null {
  const value = process.env.CONTACT_EMAIL?.trim() ?? ''
  return contactPattern.test(value) ? value : null
}

const has = (name: string) => Boolean(process.env[name]?.trim())
/** Without its settings the button is hidden, and everything else works as before. */
export const signInOn = () => has('GOOGLE_CLIENT_ID') && has('GOOGLE_CLIENT_SECRET') && has('AUTH_SECRET')
/** The public page needs somebody who can sign in and approve what goes on it. */
export const publicListOn = () => signInOn() && has('ADMIN_EMAILS')
export const isAdminEmail = (email: string) =>
  publicListOn() && process.env.ADMIN_EMAILS!.split(',').some((admin) => admin.trim() !== '' && admin.trim().toLowerCase() === email.toLowerCase())

export function appUrl(): string {
  const value = process.env.APP_URL?.trim().replace(/\/$/, '')
  if (value) return value
  if (process.env.NODE_ENV === 'production') throw new Error('APP_URL is not configured')
  return 'http://localhost:3000'
}
