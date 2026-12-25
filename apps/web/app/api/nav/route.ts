import { getNav } from '@/lib/data'
export const dynamic = 'force-dynamic'
export async function GET() {
  return Response.json(getNav(), { headers: { 'Cache-Control': 'public, s-maxage=5, stale-while-revalidate=15' } })
}
