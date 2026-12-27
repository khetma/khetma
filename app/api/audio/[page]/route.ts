import { type NextRequest, NextResponse } from 'next/server'
import { audioEnabled, pageAudio } from '@/lib/server/audio'
import { withinLimit } from '@/lib/server/rate-limit'
import { partSchema } from '@/lib/schemas'

export async function GET(request: NextRequest, { params }: { params: Promise<{ page: string }> }) {
  const page = partSchema.safeParse((await params).page)
  if (!page.success) return NextResponse.json({ error: 'not_found' }, { status: 404 })
  if (!audioEnabled()) return NextResponse.json({ error: 'not_configured' }, { status: 503 })
  if (!(await withinLimit('audio'))) return NextResponse.json({ error: 'rate_limited' }, { status: 429 })
  try {
    const locale = request.nextUrl.searchParams.get('locale') === 'en' ? 'en' : 'ar'
    const reciter = Number(request.nextUrl.searchParams.get('reciter')) || undefined
    return NextResponse.json(await pageAudio(page.data, locale, reciter), { headers: { 'Cache-Control': 'private, max-age=3600' } })
  } catch (error) {
    console.error('[audio]', error instanceof Error ? error.message : error)
    return NextResponse.json({ error: 'unavailable' }, { status: 502 })
  }
}
