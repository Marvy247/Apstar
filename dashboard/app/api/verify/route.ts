import { cacheHeaders, jsonError, readRateLimit } from '@/lib/api'
import { hasDatabase } from '@/lib/db'
import { updateEvidenceRow } from '@/lib/db/queries'
import { verifyEvidence } from '@/lib/verify'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

export async function GET(request: Request) {
  const limited = readRateLimit(request, 'verify')
  if (limited) return limited
  try {
    const result = await verifyEvidence()
    if (hasDatabase()) {
      for (const row of result.data.evidence) {
        try {
          await updateEvidenceRow(row.key, row.ok ? 'success' : 'failed', row.detail)
        } catch {
          // Best effort: the evidence table is informational only.
        }
      }
    }
    return Response.json(result, { headers: cacheHeaders('verify') })
  } catch (err) {
    return jsonError('VERIFY_FAILED', (err as Error).message, 500)
  }
}
