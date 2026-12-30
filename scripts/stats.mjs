// How much the site is used, counted from the khatmas themselves. No visitor is tracked.
import pg from 'pg'

if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is not configured')
const client = new pg.Client({ connectionString: process.env.DATABASE_URL })
await client.connect()
try {
  const { rows } = await client.query(`
    SELECT label AS period,
           (SELECT count(*)::int FROM khatmas WHERE created_at >= since) AS "khatmas started",
           (SELECT count(*)::int FROM khatmas WHERE status = 'completed' AND ended_at >= since) AS "khatmas completed",
           (SELECT count(*)::int FROM parts WHERE status = 'done' AND done_at >= since) AS "parts read",
           (SELECT count(DISTINCT reader_hash)::int FROM parts WHERE status = 'done' AND done_at >= since) AS "readers (one person counts once in each khatma)"
    FROM (VALUES (1, 'last 7 days', now() - interval '7 days'), (2, 'last 30 days', now() - interval '30 days'),
                 (3, 'all time', '-infinity'::timestamptz)) AS periods (i, label, since) ORDER BY i`)
  console.table(Object.fromEntries(rows.map(({ period, ...counts }) => [period, counts])))
} finally {
  await client.end()
}
