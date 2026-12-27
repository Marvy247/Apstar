import { loadDeployment } from '@apstar/config'
import { getBook } from '@/lib/data'
import { cacheHeaders, jsonError, parseCursor, parseLimit, readRateLimit } from '@/lib/api'
import { hasDatabase } from '@/lib/db'
import { getIndexerState, getParties, listOffers } from '@/lib/db/queries'
import { mapOffer } from '@/lib/db/map'
import { readNav } from '@/lib/chain/reads'

export const dynamic = 'force-dynamic'

const ALLOWED = new Set(['collateral', 'cash', 'sort', 'limit', 'cursor'])
const SORTS = new Set(['rate_asc', 'rate_desc', 'size_desc', 'expiry_asc'])

export async function GET(request: Request) {
  const limited = readRateLimit(request, 'book')
  if (limited) return limited
  const url = new URL(request.url)
  for (const key of url.searchParams.keys()) {
    if (!ALLOWED.has(key)) return jsonError('BAD_REQUEST', `Unknown query parameter: ${key}`, 400)
  }
  const limit = parseLimit(url, 20, 100)
  if (typeof limit !== 'number') return jsonError('BAD_REQUEST', limit.error, 400)
  const cursor = parseCursor(url)
  if (cursor && typeof cursor === 'object') return jsonError('BAD_REQUEST', cursor.error, 400)
  const sort = url.searchParams.get('sort') ?? undefined
  if (sort && !SORTS.has(sort)) return jsonError('BAD_REQUEST', 'sort must be rate_asc|rate_desc|size_desc|expiry_asc', 400)

  if (!hasDatabase()) {
    return Response.json(await getBook(), { headers: cacheHeaders('book') })
  }

  try {
    const manifest = loadDeployment()
    const collateral = url.searchParams.get('collateral') ?? undefined
    const cash = url.searchParams.get('cash') ?? undefined
    const rowMatches = (row: { collateralToken: string; cashToken: string }) => {
      if (collateral) {
        const ok =
          row.collateralToken === collateral ||
          (manifest.assets.TBILL.sac === row.collateralToken && manifest.assets.TBILL.code === collateral) ||
          (manifest.assets.TUSDC.sac === row.collateralToken && manifest.assets.TUSDC.code === collateral)
        if (!ok) return false
      }
      if (cash) {
        const ok =
          row.cashToken === cash ||
          (manifest.assets.TUSDC.sac === row.cashToken && manifest.assets.TUSDC.code === cash) ||
          (manifest.assets.TBILL.sac === row.cashToken && manifest.assets.TBILL.code === cash)
        if (!ok) return false
      }
      return true
    }
    const [rows, parties, state] = await Promise.all([
      listOffers({
        cash,
        collateral,
        sort: sort as 'rate_asc' | 'rate_desc' | 'size_desc' | 'expiry_asc' | undefined,
        limit: limit + 1,
        cursor: cursor ?? undefined,
      }),
      getParties(),
      getIndexerState(),
    ])
    const nowSecs = Math.floor(Date.now() / 1000)
    const filtered = rows
      .filter((row) => Number(row.expiryTs) > nowSecs)
      .filter((row) => (collateral || cash ? rowMatches(row) : true))
    const page = filtered.slice(0, limit)
    const nextCursor = filtered.length > limit ? page[page.length - 1]?.offerId.toString() ?? null : null
    const labels = new Map(parties.map((p) => [p.address, p.label]))
    let nav: { price: string; decimals: number; timestamp: number; ageSecs: number; stale: boolean } | undefined
    try {
      const live = await readNav()
      if (live) {
        const now = Math.floor(Date.now() / 1000)
        const ts = Number(live.timestamp)
        nav = {
          price: live.price.toString(),
          decimals: manifest.feeds.demo.decimals,
          timestamp: ts,
          ageSecs: Math.max(0, now - ts),
          stale: now - ts > manifest.params.maxNavAgeSecs,
        }
      }
    } catch {
      nav = undefined
    }
    return Response.json(
      {
        data: page.map((row) => mapOffer(row, manifest, nav, labels)),
        meta: {
          ledger: state?.lastLedger ?? 0,
          indexedAt: state?.lastRunAt?.toISOString() ?? new Date().toISOString(),
          stale: false,
          nextCursor,
        },
      },
      { headers: cacheHeaders('book') },
    )
  } catch (err) {
    return jsonError('DB_UNAVAILABLE', (err as Error).message, 503)
  }
}
