import { createHash, timingSafeEqual } from 'node:crypto'
import { z } from 'zod'
import { clientIp, jsonError, rateLimit } from '@/lib/api'
import { getPool, hasDatabase } from '@/lib/db'
import { runIndexer } from '@/lib/chain/indexer'

export const dynamic = 'force-dynamic'

const bodySchema = z.object({ maxPages: z.number().int().min(1).max(10).optional() }).strict()

function authorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET?.trim()
  const header = request.headers.get('authorization') ?? ''
  if (!secret) return false
  const expected = createHash('sha256').update(`Bearer ${secret}`).digest()
  const actual = createHash('sha256').update(header).digest()
  return timingSafeEqual(expected, actual)
}

async function handle(request: Request) {
  const ip = clientIp(request)
  const limited = rateLimit(`indexer:${ip}`, 6, 60_000)
  if (!limited.ok) {
    return Response.json(
      { error: { code: 'RATE_LIMITED', message: 'Too many indexer requests' } },
      { status: 429, headers: { 'Retry-After': String(limited.retryAfterSecs) } },
    )
  }
  if (!process.env.CRON_SECRET?.trim()) {
    return jsonError('NOT_CONFIGURED', 'CRON_SECRET is not configured', 503)
  }
  if (!authorized(request)) return jsonError('UNAUTHORIZED', 'Invalid or missing bearer token', 401)
  if (!hasDatabase()) return jsonError('DB_UNAVAILABLE', 'DATABASE_URL is not configured', 503)

  let maxPages = 10
  if (request.method === 'POST') {
    try {
      const raw = await request.json()
      const parsed = bodySchema.safeParse(raw)
      if (!parsed.success) return jsonError('BAD_REQUEST', 'Body must be { maxPages?: 1..10 }', 400)
      maxPages = parsed.data.maxPages ?? 10
    } catch {
      // Empty body is allowed (defaults to 10 pages).
    }
  }

  const pool = getPool()
  if (!pool) return jsonError('DB_UNAVAILABLE', 'DATABASE_URL is not configured', 503)
  const client = await pool.connect()
  try {
    const lock = await client.query<{ locked: boolean }>('select pg_try_advisory_lock($1) as locked', [771001])
    if (!lock.rows[0]?.locked) return Response.json({ skipped: true }, { status: 202 })
    try {
      const result = await runIndexer({ maxPages })
      return Response.json(result, { status: 200 })
    } catch (err) {
      try {
        await client.query(
          `insert into indexer_state (id, last_ledger, last_error, last_run_at) values (1, 0, $1, now())
           on conflict (id) do update set last_error = $1, last_run_at = now()`,
          [(err as Error).message],
        )
      } catch {
        // Keep the original error for the response.
      }
      return jsonError('INDEXER_FAILED', (err as Error).message, 500)
    } finally {
      await client.query('select pg_advisory_unlock($1)', [771001]).catch(() => undefined)
    }
  } finally {
    client.release()
  }
}

export async function GET(request: Request) {
  return handle(request)
}

export async function POST(request: Request) {
  return handle(request)
}
