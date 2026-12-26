// One indexer tick (AP-034). Requires DATABASE_URL.
// Loads .env.local from the repo root when present.
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const envPath = resolve(process.cwd(), '../../.env.local')
if (existsSync(envPath)) {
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
  if (!process.env.DATABASE_URL) {
    console.error('DATABASE_URL is not set. Add it to .env.local or the environment.')
    process.exit(1)
  }
  const { runIndexer } = await import('../lib/chain/indexer')
  const result = await runIndexer({ maxPages: Number(process.env.INDEXER_MAX_PAGES ?? 10) })
  console.log(JSON.stringify(result, null, 2))
}

main().catch((err) => {
  console.error(err instanceof Error ? (err.stack ?? err.message) : err)
  const cause = (err as { cause?: unknown })?.cause
  if (cause) console.error('cause:', cause)
  process.exit(1)
})
