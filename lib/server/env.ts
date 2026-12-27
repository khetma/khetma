import 'server-only'

/** Where people can write to whoever runs this site. Without it the contact and report links are hidden. */
export function contactEmail(): string | null {
  const value = process.env.CONTACT_EMAIL?.trim() ?? ''
  return /^[^\s@?&]+@[^\s@?&]+\.[^\s@?&]+$/.test(value) ? value : null
}

export function appUrl(): string {
  const value = process.env.APP_URL?.trim().replace(/\/$/, '')
  if (value) return value
  if (process.env.NODE_ENV === 'production') throw new Error('APP_URL is not configured')
  return 'http://localhost:3000'
}
