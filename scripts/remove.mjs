// Erases a reported page for good: node scripts/remove.mjs <link or id> [--yes]
// Without --yes it only shows what would go.
import pg from 'pg'

const [link = '', confirm] = process.argv.slice(2)
const [, kind, slug] = /^(?:.*\/(k|m)\/)?([2-9a-hjkmnp-z]{12})(?:[/?#].*)?$/.exec(link.trim()) ?? []
if (!slug) throw new Error('Give the link of a khatma or memorial page, or its 12-character id')
if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is not configured')
const client = new pg.Client({ connectionString: process.env.DATABASE_URL })
await client.connect()
try {
  await client.query('BEGIN')
  const { rows: [memorial] } = await client.query(
    `SELECT id, name, dua, slug = $1 AS whole FROM memorials m
     WHERE ($2::text IS DISTINCT FROM 'k' AND slug = $1)
        OR ($2::text IS DISTINCT FROM 'm' AND EXISTS (SELECT 1 FROM khatmas k WHERE k.memorial_id = m.id AND k.slug = $1))
     FOR UPDATE`,
    [slug, kind ?? null],
  )
  if (!memorial) throw new Error('Nothing has this link')
  const { rows: khatmas } = await client.query('SELECT slug, status, created_at FROM khatmas WHERE memorial_id = $1 ORDER BY created_at', [memorial.id])
  const going = memorial.whole ? khatmas : khatmas.filter((khatma) => khatma.slug === slug)
  const everything = going.length === khatmas.length
  console.log(`Name: ${memorial.name}\nPrayer: ${memorial.dua}`)
  console.table(going)
  console.log(everything ? 'The memorial page goes too.' : `The memorial page stays, with ${khatmas.length - going.length} other khatma(s).`)
  if (confirm === '--yes') {
    if (everything) await client.query('DELETE FROM memorials WHERE id = $1', [memorial.id])
    else await client.query('DELETE FROM khatmas WHERE slug = $1', [slug])
    await client.query('COMMIT')
    console.log('Erased.')
  } else console.log('Nothing was erased. Add --yes to erase it.')
} finally {
  await client.end()
}
