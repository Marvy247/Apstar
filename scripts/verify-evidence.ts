// Re-checks every evidence hash and contract wasm hash against RPC (docs/06 §5.7).
// Exits 0 only when every evidence tx is SUCCESS and every wasm hash matches.
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

function loadEnv() {
  const envPath = resolve(process.cwd(), '.env.local')
  if (!existsSync(envPath)) return
  for (const line of readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    const idx = trimmed.indexOf('=')
    if (idx < 0) continue
    const key = trimmed.slice(0, idx).trim()
    if (process.env[key] === undefined) process.env[key] = trimmed.slice(idx + 1).trim()
  }
}

async function main() {
  loadEnv()
  const { verifyEvidence } = await import('../dashboard/lib/verify')
  const result = await verifyEvidence()
  const { contracts, evidence, summary } = result.data
  console.log(`\nEvidence verification on ${result.data.network} (ledger ${result.meta.ledger})\n`)
  for (const c of contracts) {
    console.log(`  ${c.matches ? 'ok  ' : 'FAIL'} contract ${c.alias}: ${c.detail}`)
  }
  for (const row of evidence) {
    console.log(`  ${row.ok ? 'ok  ' : 'FAIL'} ${row.key}: ${row.status}${row.ledger ? ` (ledger ${row.ledger})` : ''}`)
  }
  console.log(`\n${summary.ok}/${summary.total} transactions ok, ${contracts.filter((c) => c.matches).length}/${contracts.length} contracts match.`)
  if (summary.failed > 0 || evidence.some((e) => !e.ok)) process.exit(1)
}

main().catch((err) => {
  console.error(err?.message ?? err)
  process.exit(1)
})
