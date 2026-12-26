import { describe, expect, it } from 'vitest'
import { cacheHeaders, jsonError, parseCursor, parseLimit, rateLimit } from './api'

describe('query parsing', () => {
  it('parses and clamps limit', () => {
    expect(parseLimit(new URL('http://x/api/book'), 20, 100)).toBe(20)
    expect(parseLimit(new URL('http://x/api/book?limit=500'), 20, 100)).toBe(100)
    expect(parseLimit(new URL('http://x/api/book?limit=0'), 20, 100)).toEqual({ error: expect.any(String) })
    expect(parseLimit(new URL('http://x/api/book?limit=abc'), 20, 100)).toEqual({ error: expect.any(String) })
  })

  it('parses cursor and rejects bad values', () => {
    expect(parseCursor(new URL('http://x/api/trades'))).toBeNull()
    expect(parseCursor(new URL('http://x/api/trades?cursor=42'))).toBe(42n)
    expect(parseCursor(new URL('http://x/api/trades?cursor=-1'))).toEqual({ error: expect.any(String) })
    expect(parseCursor(new URL('http://x/api/trades?cursor=1.5'))).toEqual({ error: expect.any(String) })
  })
})

describe('http helpers', () => {
  it('returns the error envelope', async () => {
    const res = jsonError('BAD_REQUEST', 'Nope', 400, { field: 'limit' })
    expect(res.status).toBe(400)
    expect(await res.json()).toEqual({ error: { code: 'BAD_REQUEST', message: 'Nope', details: { field: 'limit' } } })
  })

  it('sets cache headers per policy', () => {
    expect(cacheHeaders('book')['Cache-Control']).toContain('s-maxage=10')
    expect(cacheHeaders('none')['Cache-Control']).toBe('no-store')
  })

  it('rate limits a key after the limit', () => {
    const key = `test-${Math.random()}`
    expect(rateLimit(key, 2, 60_000).ok).toBe(true)
    expect(rateLimit(key, 2, 60_000).ok).toBe(true)
    const blocked = rateLimit(key, 2, 60_000)
    expect(blocked.ok).toBe(false)
    expect(blocked.retryAfterSecs).toBeGreaterThan(0)
  })
})
