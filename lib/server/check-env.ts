export const contactPattern = /^[^\s@?&]+@[^\s@?&]+\.[^\s@?&]+$/

/** What is wrong with the settings, in words for whoever is deploying. Empty when all is well. */
export function settingsProblems(env: Record<string, string | undefined>): string[] {
  const problems: string[] = []
  if (!env.DATABASE_URL?.trim()) problems.push('DATABASE_URL is missing')
  const address = env.APP_URL?.trim() ?? ''
  const url = URL.canParse(address) ? new URL(address) : null
  const local = url !== null && ['localhost', '127.0.0.1'].includes(url.hostname)
  if (!url) problems.push('APP_URL must be the full address of the site, such as https://khetma.app')
  else if (url.protocol !== 'https:' && !local) problems.push('APP_URL must start with https://')
  else if (url.origin !== address.replace(/\/$/, '')) problems.push('APP_URL must have nothing after the domain')
  if (Boolean(env.QF_CLIENT_ID) !== Boolean(env.QF_CLIENT_SECRET)) problems.push('QF_CLIENT_ID and QF_CLIENT_SECRET go together')
  const signIn = ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET', 'AUTH_SECRET'].filter((name) => env[name]?.trim())
  if (signIn.length % 3) problems.push('GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET and AUTH_SECRET go together')
  if (env.AUTH_SECRET?.trim() && env.AUTH_SECRET.trim().length < 32) problems.push('AUTH_SECRET is too short: make one with openssl rand -base64 32')
  if (env.ADMIN_EMAILS?.trim() && !signIn.length) problems.push('ADMIN_EMAILS needs sign-in with Google: set GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET and AUTH_SECRET')
  const hops = env.TRUSTED_PROXY_HOPS?.trim()
  if (hops && !/^[1-9]$/.test(hops)) problems.push('TRUSTED_PROXY_HOPS must be a number: 1 behind Coolify alone, 2 with Cloudflare in front')
  const email = env.CONTACT_EMAIL?.trim()
  if (email && !contactPattern.test(email)) problems.push('CONTACT_EMAIL is not an email address')
  const webhook = env.ALERT_WEBHOOK_URL?.trim()
  if (webhook && !(URL.canParse(webhook) && webhook.startsWith('https://'))) problems.push('ALERT_WEBHOOK_URL must be a full https:// address')
  if (env.QF_ENV?.trim() && !['production', 'prelive'].includes(env.QF_ENV.trim())) problems.push('QF_ENV must be production or prelive')
  return problems
}

/** Settings that work, but hardly ever are what a real site wants. */
export function settingsWarnings(env: Record<string, string | undefined>): string[] {
  const warnings: string[] = []
  if (/^https?:\/\/(localhost|127\.0\.0\.1)/.test(env.APP_URL?.trim() ?? '')) warnings.push('APP_URL is this computer: links people share will not open anywhere else')
  if (!env.TRUSTED_PROXY_HOPS?.trim()) warnings.push('TRUSTED_PROXY_HOPS is not set: 1 is used')
  if (!env.CONTACT_EMAIL?.trim()) warnings.push('CONTACT_EMAIL is not set: nobody can report a page')
  if (env.QF_CLIENT_ID && env.QF_ENV?.trim() === 'prelive') warnings.push('QF_ENV is prelive: only surahs 1 and 2 can be heard')
  return warnings
}
