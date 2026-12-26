/**
 * Evidence verification (docs/06 §5.7, AP-037): re-reads every evidence tx
 * hash and contract wasm hash from RPC. Never returns ok for unchecked data.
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

async function verifyContracts(
  manifest: ReturnType<typeof loadDeployment>,
): Promise<VerifyContractRow[]> {
  const server = getRpcServer()
  const entries = [
    { alias: 'apstar_desk', id: manifest.contracts.desk.id, wasmHash: manifest.contracts.desk.wasmHash, deployTx: manifest.contracts.desk.deployTx },
    { alias: 'apstar_oracle', id: manifest.contracts.oracle.id, wasmHash: manifest.contracts.oracle.wasmHash, deployTx: manifest.contracts.oracle.deployTx },
  ]
  const rows: VerifyContractRow[] = []
  for (const entry of entries) {
    try {
      const wasm = await withRpcRetry(() => server.getContractWasmByContractId(entry.id))
      const actual = sha256Hex(wasm)
      const matches = actual === entry.wasmHash
      rows.push({
        ...entry,
        matches,
        detail: matches ? 'on-chain wasm hash matches the manifest' : `on-chain ${actual} != manifest ${entry.wasmHash}`,
      })
    } catch (err) {
      rows.push({
        ...entry,
        matches: false,
        detail: `RPC read failed: ${(err as Error).message}`,
      })
    }
  }
  return rows
}

export async function verifyTransactions(transactions: EvidenceTransaction[]): Promise<VerifyEvidenceRow[]> {
  const server = getRpcServer()
  const rows: VerifyEvidenceRow[] = []
  for (const tx of transactions) {
    try {
      if (!/^[0-9a-f]{64}$/.test(tx.txHash)) {
        rows.push({
          key: tx.key,
          txHash: String(tx.txHash),
          description: tx.description ?? '',
          ledger: null,
          status: 'INVALID',
          ok: false,
          detail: 'hash is not 64 lowercase hex characters',
        })
        continue
      }
      const res = await withRpcRetry(() => server.getTransaction(tx.txHash))
      const ok = res.status === 'SUCCESS'
      const ledger = 'ledger' in res && res.ledger ? Number(res.ledger) : null
      rows.push({
        key: tx.key,
        txHash: tx.txHash,
        description: tx.description ?? '',
        ledger,
        status: res.status,
        ok,
        detail: ok ? 'transaction SUCCESS' : `transaction status ${res.status}`,
      })
    } catch (err) {
      rows.push({
        key: tx.key,
        txHash: tx.txHash,
        description: tx.description ?? '',
        ledger: null,
        status: 'ERROR',
        ok: false,
        detail: (err as Error).message,
      })
    }
  }
  return rows
}

export async function verifyEvidence(opts: { evidenceFilePath?: string } = {}): Promise<VerifyResult> {
  const manifest = loadDeployment()
  const evidenceFile = readEvidenceFile(opts.evidenceFilePath)
  const [contracts, evidence, head] = await Promise.all([
    verifyContracts(manifest),
    verifyTransactions(evidenceFile.transactions),
    withRpcRetry(() => getRpcServer().getLatestLedger()).catch(() => ({ sequence: 0 })),
  ])
  const failed = evidence.filter((row) => !row.ok).length + contracts.filter((row) => !row.matches).length
  return {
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
}
