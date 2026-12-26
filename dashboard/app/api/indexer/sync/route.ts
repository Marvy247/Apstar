import { clientIp, jsonError, rateLimit } from '@/lib/api'
import { getPool, hasDatabase } from '@/lib/db'
import { runIndexer } from '@/lib/chain/indexer'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

/**
 * On-demand indexer tick for the browser after a confirmed wallet action
 * (review fix): rate-limited per IP and serialised with the same advisory lock
 * as /api/indexer/run. Bounded to 2 RPC pages so the caller waits only briefly.
 */
export async function POST(request: Request) {
  const limited = rateLimit(`indexer-sync:${clientIp(request)}`, 6, 60_000)
  if (!limited.ok) {
    return Response.json(
      { error: { code: 'RATE_LIMITED', message: 'Too many sync requests' } },
      { status: 429, headers: { 'Retry-After': String(limited.retryAfterSecs) } },
    )
  }
  if (!hasDatabase()) return jsonError('DB_UNAVAILABLE', 'DATABASE_URL is not configured', 503)

  const pool = getPool()
  if (!pool) return jsonError('DB_UNAVAILABLE', 'DATABASE_URL is not configured', 503)
  const client = await pool.connect()
  try {
    const lock = await client.query<{ locked: boolean }>('select pg_try_advisory_lock($1) as locked', [771001])
    if (!lock.rows[0]?.locked) return Response.json({ skipped: true }, { status: 202 })
    try {
      const result = await runIndexer({ maxPages: 2 })
      return Response.json(result, { status: 200 })
    } catch (err) {
      return jsonError('INDEXER_FAILED', (err as Error).message, 500)
    } finally {
      await client.query('select pg_advisory_unlock($1)', [771001]).catch(() => undefined)
    }
  } finally {
    client.release()
  }
}
