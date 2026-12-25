import { getHealth } from '@/lib/data'
export const dynamic = 'force-dynamic'
export async function GET() {
  const health = getHealth()
  return Response.json(health, { status: health.ok ? 200 : 503 })
}
