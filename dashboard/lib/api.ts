/** Shared helpers for API route handlers (docs/06 §5.1). */

export function jsonError(code: string, message: string, status: number, details?: Record<string, unknown>) {
  return Response.json({ error: { code, message, ...(details ? { details } : {}) } }, { status })
}

export function cacheHeaders(policy: 'book' | 'trades' | 'nav' | 'verify' | 'none'): Record<string, string> {
  switch (policy) {
    case 'book':
      return { 'Cache-Control': 'public, s-maxage=10, stale-while-revalidate=60' }
    case 'trades':
      return { 'Cache-Control': 'public, s-maxage=10' }
    case 'nav':
      return { 'Cache-Control': 'public, s-maxage=15' }
    case 'verify':
      return { 'Cache-Control': 'public, s-maxage=60' }
    default:
      return { 'Cache-Control': 'no-store' }
  }
}

export function parseLimit(url: URL, fallback = 20, max = 100): number | { error: string } {
  const raw = url.searchParams.get('limit')
  if (raw === null) return fallback
  if (!/^\d+$/.test(raw)) return { error: 'limit must be a positive integer' }
  const value = Number(raw)
  if (value < 1) return { error: 'limit must be a positive integer' }
  return Math.min(value, max)
}

export function parseCursor(url: URL): bigint | null | { error: string } {
  const raw = url.searchParams.get('cursor')
  if (raw === null || raw === '') return null
  if (!/^\d+$/.test(raw)) return { error: 'cursor must be a non-negative integer' }
  return BigInt(raw)
}

// ---- simple in-memory rate limiter (per instance) ----

const buckets = new Map<string, { count: number; resetAt: number }>()

export function rateLimit(key: string, limit: number, windowMs: number): { ok: boolean; retryAfterSecs: number } {
  const now = Date.now()
  const current = buckets.get(key)
  if (!current || current.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs })
    return { ok: true, retryAfterSecs: 0 }
  }
  if (current.count >= limit) {
    return { ok: false, retryAfterSecs: Math.max(1, Math.ceil((current.resetAt - now) / 1000)) }
  }
  current.count += 1
  return { ok: true, retryAfterSecs: 0 }
}

/** 60 req/min/IP for read APIs (docs/06 §5.1). Returns a 429 response when exceeded. */
export function readRateLimit(request: Request, route: string): Response | null {
  const limited = rateLimit(`read:${route}:${clientIp(request)}`, 60, 60_000)
  if (limited.ok) return null
  return Response.json(
    { error: { code: 'RATE_LIMITED', message: 'Too many requests' } },
    { status: 429, headers: { 'Retry-After': String(limited.retryAfterSecs) } },
  )
}

export function clientIp(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for')
  if (forwarded) return forwarded.split(',')[0].trim()
  return request.headers.get('x-real-ip') ?? 'local'
}

export function meta(source: 'fixture' | 'chain', ledger: number, extra: Record<string, unknown> = {}) {
  return {
    source,
    ledger,
    indexedAt: new Date().toISOString(),
    stale: false,
    demo: true,
    ...extra,
  }
}
