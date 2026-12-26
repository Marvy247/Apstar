// Seeds the parties table with demo role labels from deployments/testnet.json (AP-039).
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { loadDeployment } from '@apstar/config'

function loadEnv() {
  const envPath = resolve(process.cwd(), '../../.env.local')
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
  if (!process.env.DATABASE_URL) {
    console.error('DATABASE_URL is not set. Add it to .env.local or the environment.')
    process.exit(1)
  }
  const manifest = loadDeployment()
  const { upsertPartyRow } = await import('../lib/db/queries')
  const parties: Array<{ address: string; label: string; role: string; notes: string }> = [
    { address: manifest.roles.lender, label: 'Demo lender', role: 'lender', notes: 'Posts funded offers' },
    { address: manifest.roles.borrower, label: 'Demo borrower', role: 'borrower', notes: 'Opens and closes repos' },
    { address: manifest.roles.issuer, label: 'Demo transfer agent', role: 'issuer', notes: 'Flags, authorizes, publishes NAV' },
    { address: manifest.roles.feeRecipient, label: 'Demo desk treasury', role: 'fee_recipient', notes: 'Receives the desk fee' },
    { address: manifest.roles.deployer, label: 'Demo deployer', role: 'deployer', notes: 'Deploys contracts and configures the desk' },
    { address: manifest.contracts.desk.id, label: 'Apstar desk', role: 'desk', notes: 'Custody and settlement contract' },
  ]
  for (const party of parties) await upsertPartyRow(party)
  console.log(`Seeded ${parties.length} parties from the manifest.`)
}

main().catch((err) => {
  console.error(err?.message ?? err)
  process.exit(1)
})
