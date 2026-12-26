import { z } from 'zod'
import { getTrades, meta as fixtureMeta } from '@/lib/data'
import { cacheHeaders, jsonError, parseCursor, parseLimit, readRateLimit } from '@/lib/api'
import { hasDatabase } from '@/lib/db'
import { getIndexerState, getParties, listTrades } from '@/lib/db/queries'
import { mapTradeRow } from '@/lib/db/map'

export const dynamic = 'force-dynamic'

const ALLOWED = new Set(['party', 'status', 'role', 'limit', 'cursor'])
const statusSchema = z.enum(['Open', 'MarginCalled', 'Closed', 'Defaulted'])

export async function GET(request: Request) {
  const limited = readRateLimit(request, 'trades')
  if (limited) return limited
  const url = new URL(request.url)
  for (const key of url.searchParams.keys()) {
    if (!ALLOWED.has(key)) return jsonError('BAD_REQUEST', `Unknown query parameter: ${key}`, 400)
  }
  const limit = parseLimit(url, 20, 100)
  if (typeof limit !== 'number') return jsonError('BAD_REQUEST', limit.error, 400)
  const cursor = parseCursor(url)
  if (cursor && typeof cursor === 'object') return jsonError('BAD_REQUEST', cursor.error, 400)

  const rawStatus = url.searchParams.get('status')
  let status: string[] | undefined
  if (rawStatus) {
    const parsed = rawStatus.split(',').map((s) => statusSchema.safeParse(s))
    if (parsed.some((p) => !p.success)) return jsonError('BAD_REQUEST', 'status must be Open,MarginCalled,Closed,Defaulted', 400)
    status = parsed.map((p) => (p.success ? p.data : ''))
  }
  const role = url.searchParams.get('role')
  if (role && role !== 'lender' && role !== 'borrower') return jsonError('BAD_REQUEST', 'role must be lender or borrower', 400)
  const party = url.searchParams.get('party') ?? undefined
  if (party && !/^[GC][A-Z2-7]{55}$/.test(party)) return jsonError('BAD_REQUEST', 'party must be a Stellar G... or C... address', 400)

  if (!hasDatabase()) {
    let trades = await getTrades()
    if (status) trades = trades.filter((t) => status!.includes(t.status))
    return Response.json({ data: trades, meta: fixtureMeta() }, { headers: cacheHeaders('trades') })
  }

  try {
    const [rows, parties, state] = await Promise.all([
      listTrades({
        party,
        status,
        role: role as 'lender' | 'borrower' | undefined,
        limit: limit + 1,
        cursor: cursor ?? undefined,
      }),
      getParties(),
      getIndexerState(),
    ])
    const page = rows.slice(0, limit)
    const nextCursor = rows.length > limit ? page[page.length - 1]?.tradeId.toString() ?? null : null
    const labels = new Map(parties.map((p) => [p.address, p.label]))
    return Response.json(
      {
        data: page.map((row) => mapTradeRow(row, labels)),
        meta: {
          ledger: state?.lastLedger ?? 0,
          indexedAt: state?.lastRunAt?.toISOString() ?? new Date().toISOString(),
          stale: false,
          nextCursor,
        },
      },
      { headers: cacheHeaders('trades') },
    )
  } catch (err) {
    return jsonError('DB_UNAVAILABLE', (err as Error).message, 503)
  }
}
