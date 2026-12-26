import { getNav } from '@/lib/data'
import { cacheHeaders, jsonError, parseLimit, readRateLimit } from '@/lib/api'
import { hasDatabase } from '@/lib/db'
import { getIndexerState, getNavHistory } from '@/lib/db/queries'
import { mapNavRow } from '@/lib/db/map'

export const dynamic = 'force-dynamic'

const ALLOWED = new Set(['asset', 'limit'])

export async function GET(request: Request) {
  const limited = readRateLimit(request, 'nav')
  if (limited) return limited
  const url = new URL(request.url)
  for (const key of url.searchParams.keys()) {
    if (!ALLOWED.has(key)) return jsonError('BAD_REQUEST', `Unknown query parameter: ${key}`, 400)
  }
  const limit = parseLimit(url, 50, 200)
  if (typeof limit !== 'number') return jsonError('BAD_REQUEST', limit.error, 400)
  const asset = url.searchParams.get('asset') || 'TBILL'

  if (!hasDatabase()) {
    return Response.json(await getNav(), { headers: cacheHeaders('nav') })
  }

  try {
    const [rows, state] = await Promise.all([getNavHistory(asset, limit), getIndexerState()])
    const mapped = rows.map(mapNavRow)
    const latest = mapped[0]
    const data = latest
      ? [
          {
            ...latest,
            stale: latest.ageSecs > 129_600,
          },
        ]
      : []
    return Response.json(
      {
        data,
        history: rows.map((row) => ({ asset: row.asset, price: row.price, timestamp: Number(row.ts) })).reverse(),
        production: {
          provider: 'RedStone/Reflector',
          available: false,
          reason: 'Production feed is not configured in this demo build (REDSTONE_MAINNET_FEED).',
          feeds: [{ symbol: 'TBILL', price: null, timestamp: null, available: false }],
        },
        meta: {
          ledger: state?.lastLedger ?? 0,
          indexedAt: state?.lastRunAt?.toISOString() ?? new Date().toISOString(),
          stale: false,
        },
      },
      { headers: cacheHeaders('nav') },
    )
  } catch (err) {
    return jsonError('DB_UNAVAILABLE', (err as Error).message, 503)
  }
}
