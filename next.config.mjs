import path from 'node:path'
import { fileURLToPath } from 'node:url'
import createNextIntlPlugin from 'next-intl/plugin'

const root = path.dirname(fileURLToPath(import.meta.url))

/** Static security headers. The Content-Security-Policy is per request (nonce), see proxy.ts. */
const securityHeaders = [
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  // Khatma links are private: never leak one to another site.
  { key: 'Referrer-Policy', value: 'same-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
  { key: 'Cross-Origin-Resource-Policy', value: 'same-origin' },
]

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'standalone',
  poweredByHeader: false,
  agentRules: false,
  outputFileTracingRoot: root,
  // The Quran text is read from disk at runtime, so the standalone build must carry it.
  outputFileTracingIncludes: { '/**': ['./data/quran/**'] },
  turbopack: { root },
  async headers() {
    return [
      { source: '/:path*', headers: securityHeaders },
      { source: '/images/:file*', headers: [{ key: 'Cache-Control', value: 'public, max-age=604800, stale-while-revalidate=2592000' }] },
    ]
  },
}

export default createNextIntlPlugin('./i18n/request.ts')(nextConfig)
