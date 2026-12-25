import { getBook } from '@/lib/data'
export const dynamic = 'force-dynamic'
export async function GET() {
  return Response.json(getBook(), { headers: { 'Cache-Control': 'public, s-maxage=5, stale-while-revalidate=15' } })
}
