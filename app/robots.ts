import type { MetadataRoute } from 'next'
import { appUrl } from '@/lib/server/env'

// APP_URL is only known when the app runs, not when it is built.
export const dynamic = 'force-dynamic'

// Khatma pages carry a noindex tag instead of being listed here: a crawler has to be able to
// open a page to see that tag.
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: '*', allow: '/', disallow: '/api/' }, sitemap: `${appUrl()}/sitemap.xml` }
}
