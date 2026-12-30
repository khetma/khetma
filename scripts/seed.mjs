// Sample khatmas for local development: one being read, and a memorial with three finished ones.
import { createHash, randomBytes, randomInt } from 'node:crypto'
import pg from 'pg'

if (process.env.NODE_ENV === 'production') throw new Error('Refusing to add sample data in production')
if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is not configured')

const ALPHABET = '23456789abcdefghjkmnpqrstuvwxyz'
const newSlug = () => Array.from({ length: 12 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('')
const newKey = () => randomBytes(32).toString('base64url')
const hash = (value) => createHash('sha256').update(value).digest()

const NAME = 'الحاج محمود عبد الرحمن'
const DUA = 'اللهم اغفر له وارحمه، ونوّر قبره ووسّع مدخله'
const READERS = [
  'أحمد', 'فاطمة', 'محمد', 'مريم', 'طارق', 'سلمى', 'عبد الله', 'إيمان', 'كريم', 'رضوى', 'نور', 'أحمد', 'أم يوسف',
  'ياسين', 'مريم', 'خالد', 'محمد', 'فاطمة', 'منى', 'طارق', 'حسن', 'هدى', null, 'زياد', null, null, null, 'ليلى', null, 'إيمان',
]
const HOURS_LEFT = { 13: 31, 16: 8, 19: 45, 21: 3, 22: 20, 24: 12, 28: 38 }
const FULL = READERS.map((name, i) => name ?? ['سارة', 'يوسف', 'آدم', 'زينب', 'علي'][i % 5])

const client = new pg.Client({ connectionString: process.env.DATABASE_URL })
await client.connect()

const memorial = async () => {
  const slug = newSlug()
  const { rows } = await client.query(
    `INSERT INTO memorials (slug, name, gender, dua) VALUES ($1, $2, 'm', $3) RETURNING id`,
    [slug, NAME, DUA],
  )
  return { id: rows[0].id, slug }
}

const khatma = async (memorialId, { status = 'active', endedAt = null }, part) => {
  const slug = newSlug()
  const key = newKey()
  const { rows } = await client.query(
    `INSERT INTO khatmas (memorial_id, slug, split, hold_minutes, organizer_key_hash, status, ended_at)
     VALUES ($1, $2, 'juz', 2880, $3, $4, $5) RETURNING id`,
    [memorialId, slug, hash(key), status, endedAt],
  )
  const readers = new Set()
  for (let n = 1; n <= 30; n++) {
    const { name, hours, reader } = part(n)
    if (name) readers.add(reader)
    await client.query(
      `INSERT INTO parts (khatma_id, n, status, reader_name, reader_hash, expires_at, done_at)
       VALUES ($1, $2, $3, $4, $5, now() + make_interval(hours => $6::int), $7)`,
      [
        rows[0].id, n, name ? (hours ? 'claimed' : 'done') : 'open', name, name ? hash(`sample ${reader}`) : null,
        hours ?? null, name && !hours ? (endedAt ?? new Date()) : null,
      ],
    )
  }
  if (status === 'completed') await client.query('UPDATE khatmas SET readers = $2 WHERE id = $1', [rows[0].id, readers.size])
  return { slug, key }
}

try {
  await client.query('BEGIN')
  const running = await memorial()
  const active = await khatma(running.id, {}, (n) => ({ name: READERS[n - 1], hours: HOURS_LEFT[n], reader: n }))
  const past = await memorial()
  let last
  for (const [endedAt, readers] of [['2026-10-16T18:00Z', 26], ['2026-11-20T18:00Z', 30], ['2026-12-23T08:00Z', 20]]) {
    last = await khatma(past.id, { status: 'completed', endedAt }, (n) => {
      const reader = (n - 1) % readers
      return { name: FULL[reader], reader }
    })
  }
  await client.query('COMMIT')
  const base = (process.env.APP_URL ?? 'http://localhost:3000').replace(/\/$/, '')
  console.log(`Being read:  ${base}/ar/k/${active.slug}`)
  console.log(`Organizer:   ${base}/ar/k/${active.slug}/manage#${active.key}`)
  console.log(`Finished:    ${base}/ar/k/${last.slug}/done`)
  console.log(`Memorial:    ${base}/ar/m/${past.slug}`)
} catch (error) {
  await client.query('ROLLBACK')
  throw error
} finally {
  await client.end()
}
