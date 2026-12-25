import { getStats, meta } from '@/lib/data'
export const dynamic = 'force-dynamic'
export async function GET() {
  return Response.json({ data: getStats(), meta: meta() })
}
