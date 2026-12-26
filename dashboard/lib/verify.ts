/**
 * Evidence verification (docs/06 §5.7, AP-037): re-reads every evidence tx
 * hash and contract wasm hash from RPC. Never returns ok for unchecked data.
 *
 * Reads are bounded: a quick RPC probe fails fast when the network is down,
 * each attempt has a timeout, transaction checks run with limited concurrency,
 * and the whole run has a deadline so a route does not hit the platform limit.
 */
import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { loadDeployment } from '@apstar/config'
import { getRpcServer, withRpcRetry } from './chain/rpc'

export interface EvidenceTransaction {
  key: string
  txHash: string
  description?: string
  expect?: string[]
}

export interface EvidenceFile {
  network: string
  generatedAt?: string
  contracts?: Array<{ alias: string; id: string; wasmHash: string; deployTx?: string }>
  transactions: EvidenceTransaction[]
}

export interface VerifyContractRow {
  alias: string
  id: string
  wasmHash: string
  deployTx: string | null
  matches: boolean
  detail: string
}

export interface VerifyEvidenceRow {
  key: string
  txHash: string
  description: string
  ledger: number | null
  status: string
  ok: boolean
  detail: string
}

export interface VerifyResult {
  data: {
    network: string
    checkedAt: string
    contracts: VerifyContractRow[]
    evidence: VerifyEvidenceRow[]
    summary: { total: number; ok: number; failed: number }
  }
  meta: { source: 'chain'; ledger: number; indexedAt: string; stale: boolean; demo: boolean }
}

const VERIFY_ATTEMPTS = 4
const VERIFY_ATTEMPT_TIMEOUT_MS = 5_000
const VERIFY_CONCURRENCY = 6
const VERIFY_DEADLINE_MS = 45_000
const PROBE_ATTEMPTS = 2
const PROBE_TIMEOUT_MS = 4_000
const CACHE_TTL_MS = 45_000

let cached: { at: number; result: VerifyResult } | null = null

export function evidencePath(): string | null {
  const candidates = [
    ...(process.env.EVIDENCE_PATH ? [resolve(process.env.EVIDENCE_PATH)] : []),
    resolve(process.cwd(), 'evidence/evidence.json'),
    resolve(process.cwd(), '../../evidence/evidence.json'),
    resolve(process.cwd(), '../evidence/evidence.json'),
    resolve(process.cwd(), 'data/evidence.json'),
    resolve(process.cwd(), 'dashboard/data/evidence.json'),
  ]
  return candidates.find((candidate) => existsSync(candidate)) ?? null
}

export function readEvidenceFile(path?: string): EvidenceFile {
  const resolved = path ?? evidencePath()
  if (!resolved) throw new Error('evidence/evidence.json not found')
  const raw = JSON.parse(readFileSync(resolved, 'utf8')) as EvidenceFile
  if (!raw || !Array.isArray(raw.transactions)) throw new Error('evidence file has no transactions list')
  return raw
}

function sha256Hex(bytes: Uint8Array): string {
  return createHash('sha256').update(bytes).digest('hex')
}

function verifyRetry<T>(fn: () => Promise<T>, deadline?: number): Promise<T> {
  return withRpcRetry(fn, VERIFY_ATTEMPTS, { timeoutMs: VERIFY_ATTEMPT_TIMEOUT_MS, deadline })
}

async function verifyContracts(
  manifest: ReturnType<typeof loadDeployment>,
  deadline?: number,
): Promise<VerifyContractRow[]> {
  const server = getRpcServer()
  const entries = [
    { alias: 'apstar_desk', id: manifest.contracts.desk.id, wasmHash: manifest.contracts.desk.wasmHash, deployTx: manifest.contracts.desk.deployTx },
    { alias: 'apstar_oracle', id: manifest.contracts.oracle.id, wasmHash: manifest.contracts.oracle.wasmHash, deployTx: manifest.contracts.oracle.deployTx },
  ]
  return Promise.all(
    entries.map(async (entry) => {
      try {
        const wasm = await verifyRetry(() => server.getContractWasmByContractId(entry.id), deadline)
        const actual = sha256Hex(wasm)
        const matches = actual === entry.wasmHash
        return {
          ...entry,
          matches,
          detail: matches ? 'on-chain wasm hash matches the manifest' : `on-chain ${actual} != manifest ${entry.wasmHash}`,
        }
      } catch (err) {
        return {
          ...entry,
          matches: false,
          detail: `RPC read failed: ${(err as Error).message}`,
        }
      }
    }),
  )
}

export async function verifyTransactions(
  transactions: EvidenceTransaction[],
  opts: { deadline?: number } = {},
): Promise<VerifyEvidenceRow[]> {
  const server = getRpcServer()
  const rows = new Array<VerifyEvidenceRow>(transactions.length)
  let next = 0

  async function check(tx: EvidenceTransaction): Promise<VerifyEvidenceRow> {
    const base = { key: tx.key, txHash: String(tx.txHash), description: tx.description ?? '' }
    if (!/^[0-9a-f]{64}$/.test(tx.txHash)) {
      return { ...base, ledger: null, status: 'INVALID', ok: false, detail: 'hash is not 64 lowercase hex characters' }
    }
    try {
      const res = await verifyRetry(() => server.getTransaction(tx.txHash), opts.deadline)
      const ok = res.status === 'SUCCESS'
      const ledger = 'ledger' in res && res.ledger ? Number(res.ledger) : null
      return {
        ...base,
        ledger,
        status: res.status,
        ok,
        detail: ok ? 'transaction SUCCESS' : `transaction status ${res.status}`,
      }
    } catch (err) {
      return { ...base, ledger: null, status: 'ERROR', ok: false, detail: (err as Error).message }
    }
  }

  async function worker() {
    while (true) {
      const index = next++
      if (index >= transactions.length) return
      rows[index] = await check(transactions[index])
    }
  }

  const workers = Math.min(VERIFY_CONCURRENCY, Math.max(1, transactions.length))
  await Promise.all(Array.from({ length: workers }, () => worker()))
  return rows
}

export async function verifyEvidence(opts: { evidenceFilePath?: string } = {}): Promise<VerifyResult> {
  if (!opts.evidenceFilePath && cached && Date.now() - cached.at < CACHE_TTL_MS) {
    return cached.result
  }
  const manifest = loadDeployment()
  const evidenceFile = readEvidenceFile(opts.evidenceFilePath)
  // Probe RPC first so a total outage fails in a few seconds instead of timing out.
  let head: { sequence?: number }
  try {
    head = await withRpcRetry(() => getRpcServer().getLatestLedger(), PROBE_ATTEMPTS, { timeoutMs: PROBE_TIMEOUT_MS })
  } catch (err) {
    throw new Error(`RPC unavailable: ${(err as Error).message}`)
  }
  const deadline = Date.now() + VERIFY_DEADLINE_MS
  const [contracts, evidence] = await Promise.all([
    verifyContracts(manifest, deadline),
    verifyTransactions(evidenceFile.transactions, { deadline }),
  ])
  const failed = evidence.filter((row) => !row.ok).length + contracts.filter((row) => !row.matches).length
  const result: VerifyResult = {
    data: {
      network: manifest.network,
      checkedAt: new Date().toISOString(),
      contracts,
      evidence,
      summary: { total: evidence.length, ok: evidence.length - evidence.filter((row) => !row.ok).length, failed },
    },
    meta: {
      source: 'chain',
      ledger: Number(head.sequence ?? 0),
      indexedAt: new Date().toISOString(),
      stale: false,
      demo: true,
    },
  }
  if (failed === 0) cached = { at: Date.now(), result }
  return result
}
