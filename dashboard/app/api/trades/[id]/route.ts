import { getTrade } from '@/lib/data'
import { serializeQuote } from '@/lib/serialize'
import { cacheHeaders, jsonError, readRateLimit } from '@/lib/api'
import { hasDatabase } from '@/lib/db'
import { getEventsForTrade, getParties, getTradeById } from '@/lib/db/queries'
import { mapBoundQuote, mapEventRow, mapTradeRow } from '@/lib/db/map'
import { readQuote } from '@/lib/chain/reads'

export const dynamic = 'force-dynamic'

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const limited = readRateLimit(request, 'trade')
  if (limited) return limited
  const { id } = await params
  if (!/^\d+$/.test(id)) return jsonError('BAD_REQUEST', 'Trade id must be a positive integer', 400)
  const tradeId = BigInt(id)
  if (tradeId <= 0n) return jsonError('BAD_REQUEST', 'Trade id must be a positive integer', 400)

  if (!hasDatabase()) {
    const fixture = await getTrade(Number(tradeId))
    if (!fixture) return jsonError('NotFound', 'Trade not found on this desk', 404)
    return Response.json(
      { data: { ...fixture.data, quote: serializeQuote(fixture.data.quote) }, meta: fixture.meta },
      { headers: cacheHeaders('none') },
    )
  }

  try {
    const [row, parties] = await Promise.all([getTradeById(tradeId), getParties()])
    if (!row) return jsonError('NotFound', 'Trade not found on this desk', 404)
    const events = await getEventsForTrade(tradeId)
    const labels = new Map(parties.map((p) => [p.address, p.label]))
    let quote = null
    let rpcError = false
    try {
      const live = await readQuote(tradeId)
      quote = live ? mapBoundQuote(live) : null
    } catch {
      rpcError = true
    }
    return Response.json(
      {
        data: { trade: mapTradeRow(row, labels), quote, events: events.map(mapEventRow) },
        meta: { ledger: row.lastLedger, indexedAt: new Date().toISOString(), stale: false, rpcError },
      },
      { headers: cacheHeaders('none') },
    )
  } catch (err) {
    return jsonError('DB_UNAVAILABLE', (err as Error).message, 503)
  }
}
