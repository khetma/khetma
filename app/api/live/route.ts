export const dynamic = 'force-dynamic'

/**
 * Is the app itself running? For whatever restarts the container or stops sending it visitors.
 * It leaves the database out on purpose: when that is away for a moment, the pages that don't
 * need it should stay up. /api/health includes the database and is for monitoring.
 */
export const GET = () => Response.json({ ok: true })
