import { dbLatencyMs, hasDatabase } from '@/lib/db'
import { getIndexerState } from '@/lib/db/queries'
import { rpcHead } from '@/lib/chain/rpc'
import { cacheHeaders } from '@/lib/api'

export const dynamic = 'force-dynamic'

let cached: { at: number; status: number; body: unknown } | null = null

export async function GET() {
  if (cached && Date.now() - cached.at < 5_000) {
    return Response.json(cached.body, { status: cached.status, headers: cacheHeaders('none') })
  }

  let db: { ok: boolean; latencyMs: number; error?: string } = { ok: false, latencyMs: 0 }
  if (hasDatabase()) {
    db = await Promise.race([
      dbLatencyMs(),
      new Promise<{ ok: boolean; latencyMs: number; error?: string }>((resolve) =>
        setTimeout(() => resolve({ ok: false, latencyMs: 3_000, error: 'DB_TIMEOUT' }), 3_000),
      ),
    ])
  }

  let rpc = { ok: false, ledger: 0, latencyMs: 0 }
  try {
    const head = await rpcHead(2, 2_500)
    rpc = { ok: true, ledger: head.ledger, latencyMs: head.latencyMs }
  } catch {
    rpc = { ok: false, ledger: 0, latencyMs: 0 }
  }

  let indexer: {
    lastLedger: number | null
    lagLedgers: number | null
    lastRunAt: string | null
    lastError: string | null
    fresh: boolean
  } = { lastLedger: null, lagLedgers: null, lastRunAt: null, lastError: null, fresh: false }
  if (db.ok) {
    try {
      const state = await getIndexerState()
      if (state) {
        const lag = rpc.ok ? Math.max(0, rpc.ledger - state.lastLedger) : null
        indexer = {
          lastLedger: state.lastLedger,
          lagLedgers: lag,
          lastRunAt: state.lastRunAt?.toISOString() ?? null,
          lastError: state.lastError ?? null,
          fresh: lag !== null && lag <= 100,
        }
      }
    } catch (err) {
      indexer = { lastLedger: null, lagLedgers: null, lastRunAt: null, lastError: (err as Error).message, fresh: false }
    }
  }

  // Healthy means the services the app depends on are up. Indexer freshness is
  // reported separately (fresh + lagLedgers) because the Hobby cron runs daily.
  const ok = db.ok && rpc.ok && !indexer.lastError
  const body = {
    ok,
    db,
    rpc,
    indexer,
    version: '0.1.0',
    source: hasDatabase() ? 'chain' : 'fixture',
  }
  const status = ok ? 200 : 503
  cached = { at: Date.now(), status, body }
  return Response.json(body, { status, headers: cacheHeaders('none') })
}
