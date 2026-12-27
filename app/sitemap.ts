import type { MetadataRoute } from 'next'
import { appUrl } from '@/lib/server/env'
import { sitemapEntries } from '@/lib/server/seo'

// APP_URL is only known when the app runs, not when it is built.
export const dynamic = 'force-dynamic'

export default function sitemap(): MetadataRoute.Sitemap {
  return sitemapEntries(appUrl())
}
