import 'server-only'
import { Pool, type PoolClient } from 'pg'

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
    })
    globals.__khatmaPool.on('error', (error) => console.error('[db] idle client error:', error.message))
  }
  return globals.__khatmaPool
}

export type Queryable = Pick<PoolClient, 'query'>

/** Values are always bind parameters ($1, $2 …), never spliced into the SQL text. */
export async function query<Row>(text: string, values: unknown[] = [], on: Queryable = pool()): Promise<Row[]> {
  return (await on.query(text, values)).rows as Row[]
}

export async function transaction<T>(run: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await pool().connect()
  try {
    await client.query('BEGIN')
    const result = await run(client)
    await client.query('COMMIT')
    return result
  } catch (error) {
    await client.query('ROLLBACK').catch(() => undefined)
    throw error
  } finally {
    client.release()
  }
}
