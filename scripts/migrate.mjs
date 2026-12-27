// Applies db/migrations/*.sql in order, each once, inside a transaction.
import { readdir, readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import pg from 'pg'

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '../db/migrations')
if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is not configured')
const client = new pg.Client({ connectionString: process.env.DATABASE_URL })
await client.connect()
try {
  // Two containers starting together must not migrate at the same time.
  await client.query('SELECT pg_advisory_lock(727001)')
  await client.query(
    'CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())',
  )
  const { rows } = await client.query('SELECT name FROM schema_migrations')
  const applied = new Set(rows.map((row) => row.name))
  for (const name of (await readdir(dir)).filter((file) => file.endsWith('.sql')).sort()) {
    if (applied.has(name)) continue
    await client.query('BEGIN')
    try {
      await client.query(await readFile(path.join(dir, name), 'utf8'))
      await client.query('INSERT INTO schema_migrations (name) VALUES ($1)', [name])
      await client.query('COMMIT')
    } catch (error) {
      await client.query('ROLLBACK')
      throw error
    }
    console.log(`applied ${name}`)
  }
  console.log('database is up to date')
} finally {
  await client.end()
}
