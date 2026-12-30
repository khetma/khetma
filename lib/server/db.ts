import 'server-only'
import pg, { Pool, type PoolClient } from 'pg'

// Survives dev hot reloads, so edits don't open a new pool each time.
const globals = globalThis as typeof globalThis & { __khatmaPool?: Pool }

function pool(): Pool {
  if (!globals.__khatmaPool) {
    const connectionString = process.env.DATABASE_URL
    if (!connectionString) throw new Error('DATABASE_URL is not configured')
    globals.__khatmaPool = new Pool({
      connectionString,
      max: Number.parseInt(process.env.DB_POOL_MAX ?? '', 10) || 10,
      idleTimeoutMillis: 30_000,
      // Under too much load, fail quickly instead of piling up requests that nobody waits for.
      connectionTimeoutMillis: 5_000,
      statement_timeout: 10_000,
      lock_timeout: 5_000,
      idle_in_transaction_session_timeout: 15_000,
      // Postgres stops slow queries itself. This is for a connection that died without a word.
      query_timeout: 12_000,
      keepAlive: true,
    })
    globals.__khatmaPool.on('error', (error) => console.error('[db] idle client error:', error.message))
  }
  return globals.__khatmaPool
}

/**
 * Postgres stops a slow query after ten seconds, so no answer at all means that the connection died
 * without a word. The others were opened the same way and are most likely dead too: start afresh.
 */
function isDead(error: unknown, from: unknown): boolean {
  if (!(error instanceof Error && error.message === 'Query read timeout')) return false
  // Only once, however many queries were waiting on it.
  if (from === globals.__khatmaPool) {
    globals.__khatmaPool?.end().catch(() => undefined)
    globals.__khatmaPool = undefined
  }
  return true
}

export type Queryable = Pick<PoolClient, 'query'>

/** Values are always bind parameters ($1, $2 …), never spliced into the SQL text. */
export async function query<Row>(text: string, values: unknown[] = [], on: Queryable = pool()): Promise<Row[]> {
  try {
    return (await on.query(text, values)).rows as Row[]
  } catch (error) {
    isDead(error, on)
    // Postgres repeats the whole row here, with people's names, and errors are written to the log.
    if (error instanceof pg.DatabaseError) delete error.detail
    throw error
  }
}

export async function transaction<T>(run: (client: PoolClient) => Promise<T>): Promise<T> {
  const from = pool()
  const client = await from.connect()
  let broken = false
  try {
    await client.query('BEGIN')
    const result = await run(client)
    await client.query('COMMIT')
    return result
  } catch (error) {
    broken = isDead(error, from)
    if (!broken) await client.query('ROLLBACK').catch(() => { broken = true })
    throw error
  } finally {
    client.release(broken)
  }
}
