import { getTrades, meta } from '@/lib/data'
export const dynamic = 'force-dynamic'
export async function GET(request: Request) {
  const url = new URL(request.url)
  const status = url.searchParams.get('status')
  let trades = getTrades()
  if (status) {
    const allowed = new Set(status.split(','))
    trades = trades.filter((t) => allowed.has(t.status))
  }
  return Response.json({ data: trades, meta: meta() })
}
