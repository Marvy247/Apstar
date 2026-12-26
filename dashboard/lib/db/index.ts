import 'server-only'
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres'
import { Pool } from 'pg'
import * as schema from './schema'

type Db = NodePgDatabase<typeof schema>

declare global {
  var __apstarPool: Pool | undefined
  var __apstarDb: Db | undefined
}

export function databaseUrl(): string | null {
  const url = process.env.DATABASE_URL?.trim()
  return url ? url : null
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
export async function dbLatencyMs(): Promise<{ ok: boolean; latencyMs: number }> {
  const pool = getPool()
  if (!pool) return { ok: false, latencyMs: 0 }
  const started = Date.now()
  try {
    await pool.query('select 1')
    return { ok: true, latencyMs: Date.now() - started }
  } catch {
    return { ok: false, latencyMs: Date.now() - started }
  }
}
