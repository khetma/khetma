const isDev = process.env.NODE_ENV !== 'production'

/** Hosts Quran Foundation serves verse recordings from. Also the allowlist in lib/server/audio.ts. */
export const AUDIO_HOSTS = [
  'verses.quran.foundation',
  'verses.quran.com',
  'audio.qurancdn.com',
  'mirrors.quranicaudio.com',
  'download.quranicaudio.com',
]

/** Per-request policy. Next.js stamps the nonce on its own scripts; nothing else may run. */
export function buildContentSecurityPolicy(nonce: string): string {
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}'${isDev ? " 'unsafe-eval'" : ''}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    `connect-src 'self'${isDev ? ' ws:' : ''}`,
    `media-src ${AUDIO_HOSTS.map((host) => `https://${host}`).join(' ')}`,
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "object-src 'none'",
  ].join('; ')
}
