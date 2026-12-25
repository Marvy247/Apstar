import { getTrade } from '@/lib/data'
import { serializeQuote } from '@/lib/serialize'
export const dynamic = 'force-dynamic'
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const tradeId = Number(id)
  if (!Number.isInteger(tradeId) || tradeId <= 0) {
    return Response.json({ error: { code: 'InvalidId', message: 'Trade id must be a positive integer' } }, { status: 400 })
  }
  const result = getTrade(tradeId)
  if (!result) {
    return Response.json({ error: { code: 'NotFound', message: 'Trade not found on this desk' } }, { status: 404 })
  }
  return Response.json({
    data: { ...result.data, quote: serializeQuote(result.data.quote) },
    meta: result.meta,
  })
}
