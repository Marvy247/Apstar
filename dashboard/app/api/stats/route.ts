import { getStats, meta as fixtureMeta } from '@/lib/data'
import { cacheHeaders, jsonError, readRateLimit } from '@/lib/api'
import { hasDatabase } from '@/lib/db'
import { getIndexerState, getLatestNav, getStats as getStatsFromDb } from '@/lib/db/queries'

export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  const limited = readRateLimit(request, 'stats')
  if (limited) return limited
  if (!hasDatabase()) {
    return Response.json({ data: await getStats(), meta: fixtureMeta() }, { headers: cacheHeaders('nav') })
  }
  try {
    const [stats, nav, state] = await Promise.all([getStatsFromDb(), getLatestNav('TBILL'), getIndexerState()])
    return Response.json(
      {
        data: {
          offersOpen: Number(stats?.offersOpen ?? 0),
          tradesOpen: Number(stats?.tradesOpen ?? 0),
          principalOpen: String(stats?.principalOpen ?? '0'),
          collateralOpen: String(stats?.collateralOpen ?? '0'),
          volumeTotal: String(stats?.volumeTotal ?? '0'),
          interestPaid: String(stats?.interestPaid ?? '0'),
          avgRateBps: Number(stats?.avgRateBps ?? 0),
          feesPaid: String(stats?.feesPaid ?? '0'),
          ...(nav ? { nav: nav.price } : {}),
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
