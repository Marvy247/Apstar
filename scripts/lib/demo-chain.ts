// Helpers for the live demo lifecycle script (AP-054). Signs with the local
// testnet demo keys from .env.local; never logs secrets.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { FeeBumpTransaction, Keypair, TransactionBuilder } from '@stellar/stellar-sdk'
import { Client as DeskClient } from '@apstar/bindings-desk'
import { Client as OracleClient } from '@apstar/bindings-oracle'
import { Client as TokenClient } from '@apstar/bindings-tbill'
import { horizonUrl, loadEnv, readManifest, rpcUrl, keypairFor, type Role } from './common'

export interface EvidenceTx {
  key: string
  txHash: string
  description: string
  expect?: string[]
}

export function manifest() {
  return readManifest()
}

function base(role: Role) {
  const kp = keypairFor(role)
  return { networkPassphrase: 'Test SDF Network ; September 2015', rpcUrl: rpcUrl(), publicKey: kp.publicKey(), kp }
}

function signer(kp: Keypair) {
  return async (xdr: string) => {
    const tx = TransactionBuilder.fromXDR(xdr, 'Test SDF Network ; September 2015')
    if (tx instanceof FeeBumpTransaction) {
      tx.sign(kp)
    } else {
      tx.sign(kp)
    }
    return { signedTxXdr: tx.toXDR() }
  }
}

const clients = new Map<string, unknown>()
function cached<T>(key: string, make: () => T): T {
  if (!clients.has(key)) clients.set(key, make())
  return clients.get(key) as T
}

export function desk(role: Role = 'deployer') {
  return cached(`desk:${role}`, () => {
    const m = manifest()
    const b = base(role)
    return new DeskClient({
      contractId: m.contracts.desk.id,
      networkPassphrase: b.networkPassphrase,
      rpcUrl: b.rpcUrl,
      publicKey: b.publicKey,
      signTransaction: signer(b.kp) as never,
    })
  })
}

export function oracle(role: Role = 'issuer') {
  return cached(`oracle:${role}`, () => {
    const m = manifest()
    const b = base(role)
    return new OracleClient({
      contractId: m.contracts.oracle.id,
      networkPassphrase: b.networkPassphrase,
      rpcUrl: b.rpcUrl,
      publicKey: b.publicKey,
      signTransaction: signer(b.kp) as never,
    })
  })
}

export function tokenClient(tokenId: string): TokenClient {
  return cached(`token:${tokenId}`, () => {
    const b = base('deployer')
    return new TokenClient({
      contractId: tokenId,
      networkPassphrase: b.networkPassphrase,
      rpcUrl: b.rpcUrl,
      publicKey: b.publicKey,
    })
  })
}

export function tbill() {
  return tokenClient(manifest().assets.TBILL.sac)
}

export function tbillAs(role: Role = 'issuer') {
  return cached(`tbillAs:${role}`, () => {
    const m = manifest()
    const b = base(role)
    return new TokenClient({
      contractId: m.assets.TBILL.sac,
      networkPassphrase: b.networkPassphrase,
      rpcUrl: b.rpcUrl,
      publicKey: b.publicKey,
      signTransaction: signer(b.kp) as never,
    })
  })
}

export function tusc() {
  return tokenClient(manifest().assets.TUSDC.sac)
}

export function addressOf(role: Role): string {
  return keypairFor(role).publicKey()
}

/** Retry a read or build on transient RPC failures (never retries contract errors). */
export async function retry<T>(label: string, fn: () => Promise<T>, attempts = 20): Promise<T> {
  let lastError: unknown
  for (let attempt = 0; attempt < attempts; attempt++) {
    try {
      return await fn()
    } catch (err) {
      lastError = err
      const message = err instanceof Error ? err.message : String(err)
      const transient = /Account not found|fetch failed|ECONN|ETIMEDOUT|timed out|timeout|503|502|Service Unavailable/i.test(message)
      if (process.env.DEBUG_DEMO) console.error(`  retry ${attempt + 1}/${attempts} ${label}: ${message}`)
      if (!transient || attempt === attempts - 1) break
      await new Promise((r) => setTimeout(r, 500 + 250 * attempt + Math.floor(Math.random() * 400)))
    }
  }
  throw new Error(`${label}: ${lastError instanceof Error ? lastError.message : String(lastError)}`)
}

type Sendable<T> = { signAndSend: () => Promise<{ result: T; sendTransactionResponse?: { hash?: string }; getTransactionResponse?: { ledger?: number } }> }

/** Submit an assembled transaction (built lazily so transient RPC failures can retry) and return its hash. */
export async function submit<T>(label: string, build: () => Promise<Sendable<T>>) {
  let tx: Sendable<T>
  try {
    tx = await retry(label, build, 20)
  } catch (err) {
    throw new Error(`${label}: simulation/build failed: ${(err as Error).message}`)
  }
  let sent
  try {
    sent = await tx.signAndSend()
  } catch (err) {
    throw new Error(`${label}: send failed: ${(err as Error).message}`)
  }
  const result = sent.result as unknown
  if (result && typeof result === 'object' && 'isErr' in result && typeof (result as { isErr: () => boolean }).isErr === 'function') {
    const res = result as { isErr: () => boolean; unwrapErr?: () => { message?: string } }
    if (res.isErr()) throw new Error(`${label}: contract error: ${res.unwrapErr?.().message ?? 'unknown'}`)
  }
  const hash = sent.sendTransactionResponse?.hash
  if (!hash) throw new Error(`${label}: transaction returned without a hash`)
  console.log(`  ok  ${label}  ${hash}${sent.getTransactionResponse?.ledger ? ` (ledger ${sent.getTransactionResponse.ledger})` : ''}`)
  return { hash, result, ledger: sent.getTransactionResponse?.ledger }
}

export function unwrapOk(result: unknown): unknown {
  if (result && typeof result === 'object' && 'isOk' in result && typeof (result as { isOk: () => boolean }).isOk === 'function') {
    const r = result as { isOk: () => boolean; unwrap: () => unknown }
    if (r.isOk()) return r.unwrap()
  }
  return result
}

export function appendEvidence(entries: EvidenceTx[]): void {
  const path = resolve(process.cwd(), 'evidence/evidence.json')
  const existing = existsSync(path)
    ? (JSON.parse(readFileSync(path, 'utf8')) as { transactions: EvidenceTx[]; [k: string]: unknown })
    : { transactions: [] }
  const byKey = new Map((existing.transactions ?? []).map((t) => [t.key, t]))
  for (const entry of entries) {
    if (!/^[0-9a-f]{64}$/.test(entry.txHash)) throw new Error(`refusing to record invalid hash for ${entry.key}`)
    byKey.set(entry.key, entry)
  }
  const out = { ...existing, generatedAt: new Date().toISOString(), transactions: [...byKey.values()] }
  writeFileSync(path, `${JSON.stringify(out, null, 2)}\n`)
}

export { loadEnv }

interface HorizonBalance {
  asset_code?: string
  asset_issuer?: string
  balance: string
  is_authorized?: boolean
}

export async function accountBalances(address: string): Promise<HorizonBalance[]> {
  const res = await fetch(`${horizonUrl()}/accounts/${address}`)
  if (res.status === 404) return []
  if (!res.ok) throw new Error(`Horizon account ${address} returned ${res.status}`)
  const body = (await res.json()) as { balances?: HorizonBalance[] }
  return body.balances ?? []
}

function toUnits(amount: string): bigint {
  const [whole, frac = ''] = amount.split('.')
  const padded = (frac + '0000000').slice(0, 7)
  return BigInt(whole || '0') * 10_000_000n + BigInt(padded)
}

/** Classic asset balance (in stroops) from Horizon; matches the SAC token balance. */
export async function assetBalance(code: 'TBILL' | 'TUSDC', address: string): Promise<bigint> {
  const m = manifest()
  const asset = m.assets[code]
  const balances = await accountBalances(address)
  const row = balances.find((b) => b.asset_code === asset.code && b.asset_issuer === asset.issuer)
  return row ? toUnits(row.balance) : 0n
}

/** Trustline authorization flag on Horizon for a classic asset. */
export async function assetAuthorized(code: 'TBILL' | 'TUSDC', address: string): Promise<boolean> {
  const m = manifest()
  const asset = m.assets[code]
  const balances = await accountBalances(address)
  const row = balances.find((b) => b.asset_code === asset.code && b.asset_issuer === asset.issuer)
  return row ? row.is_authorized !== false : false
}
