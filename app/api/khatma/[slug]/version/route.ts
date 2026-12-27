import { slugSchema } from '@/lib/schemas'
import { boardVersion } from '@/lib/server/khatma.service'

/** Open khatma pages ask this every half minute and only reload when the answer changes. */
export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const slug = slugSchema.safeParse((await params).slug)
  const version = slug.success ? await boardVersion(slug.data) : null
  return Response.json({ version }, { status: version ? 200 : 404, headers: { 'Cache-Control': 'no-store' } })
}
