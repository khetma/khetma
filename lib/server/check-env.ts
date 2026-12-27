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
  return problems
}
