import 'server-only'
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres'
import { Pool } from 'pg'
import * as schema from './schema'

type Db = NodePgDatabase<typeof schema>

declare global {
  var __apstarPool: Pool | undefined
  var __apstarDb: Db | undefined
}

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '::1'])

/** Trim the URL and force SSL on remote hosts when no sslmode is set (Render and most hosts require it). */
export function databaseUrl(): string | null {
  const raw = process.env.DATABASE_URL?.trim()
  if (!raw) return null
  try {
    const url = new URL(raw)
    if (!LOCAL_HOSTS.has(url.hostname) && !url.searchParams.has('sslmode')) {
      url.searchParams.set('sslmode', 'require')
    }
    return url.toString()
  } catch {
    return raw
  }
}

export function hasDatabase(): boolean {
  return databaseUrl() !== null
}

export function getPool(): Pool | null {
  const url = databaseUrl()
  if (!url) return null
  if (!globalThis.__apstarPool) {
    globalThis.__apstarPool = new Pool({ connectionString: url, max: 5, idleTimeoutMillis: 10_000 })
  }
  return globalThis.__apstarPool
}

export function getDb(): Db | null {
  const pool = getPool()
  if (!pool) return null
  if (!globalThis.__apstarDb) globalThis.__apstarDb = drizzle(pool, { schema })
  return globalThis.__apstarDb
}

/** Measure a simple `select 1` round-trip. Returns null when no DB is configured. */
export async function dbLatencyMs(): Promise<{ ok: boolean; latencyMs: number; error?: string }> {
  const pool = getPool()
  if (!pool) return { ok: false, latencyMs: 0 }
  const started = Date.now()
  try {
    await pool.query('select 1')
    return { ok: true, latencyMs: Date.now() - started }
  } catch (err) {
    const code = (err as { code?: string }).code
    const message = code ?? (err as Error).message
    return { ok: false, latencyMs: Date.now() - started, error: message.slice(0, 160) }
  }
}
