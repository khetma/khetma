import { type NextRequest, NextResponse } from 'next/server'
import { audioEnabled, reciters } from '@/lib/server/audio'
import { withinLimit } from '@/lib/server/rate-limit'

export async function GET(request: NextRequest) {
  if (!audioEnabled()) return NextResponse.json({ error: 'not_configured' }, { status: 503 })
  if (!(await withinLimit('audio'))) return NextResponse.json({ error: 'rate_limited' }, { status: 429 })
  try {
    const list = await reciters(request.nextUrl.searchParams.get('locale') === 'en' ? 'en' : 'ar')
    return NextResponse.json(list, { headers: { 'Cache-Control': 'private, max-age=3600' } })
  } catch (error) {
    console.error('[reciters]', error instanceof Error ? error.message : error)
    return NextResponse.json({ error: 'unavailable' }, { status: 502 })
  }
}
