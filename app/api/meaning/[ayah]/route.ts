import { type NextRequest, NextResponse } from 'next/server'
import { quran } from '@/lib/quran/data'
import { ayahSchema } from '@/lib/schemas'
import { audioEnabled } from '@/lib/server/audio'
import { meaning } from '@/lib/server/meaning'
import { withinLimit } from '@/lib/server/rate-limit'

export async function GET(request: NextRequest, { params }: { params: Promise<{ ayah: string }> }) {
  const ayah = ayahSchema.safeParse((await params).ayah)
  const [surah, number] = ayah.success ? ayah.data.split(':').map(Number) : []
  if (!ayah.success || number! > quran().surahs[surah! - 1]!.ayahs) return NextResponse.json({ error: 'not_found' }, { status: 404 })
  if (!audioEnabled()) return NextResponse.json({ error: 'not_configured' }, { status: 503 })
  if (!(await withinLimit('meaning'))) return NextResponse.json({ error: 'rate_limited' }, { status: 429 })
  try {
    const found = await meaning(ayah.data, request.nextUrl.searchParams.get('locale') === 'en' ? 'en' : 'ar')
    if (!found) return NextResponse.json({ error: 'not_found' }, { status: 404 })
    return NextResponse.json(found, { headers: { 'Cache-Control': 'private, max-age=3600' } })
  } catch (error) {
    console.error('[meaning]', error instanceof Error ? error.message : error)
    return NextResponse.json({ error: 'unavailable' }, { status: 502 })
  }
}
