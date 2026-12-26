// Copies the repo manifest and evidence into the web app so a Vercel build with
// Root Directory = dashboard can trace them (AP-055). Run after evidence
// changes: pnpm publish:evidence
import { copyFileSync, existsSync, mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')

function copy(from: string, to: string) {
  if (!existsSync(from)) {
    console.warn(`publish-evidence: missing ${from}, skipped`)
    return
  }
  mkdirSync(dirname(to), { recursive: true })
  copyFileSync(from, to)
  console.log(`publish-evidence: ${from} -> ${to}`)
}

copy(resolve(ROOT, 'evidence/evidence.json'), resolve(ROOT, 'dashboard/data/evidence.json'))
copy(resolve(ROOT, 'deployments/testnet.json'), resolve(ROOT, 'dashboard/deployments/testnet.json'))
