import { rpc } from '@stellar/stellar-sdk'
import { getNetwork } from '@apstar/config'

const network = getNetwork(process.env.NEXT_PUBLIC_NETWORK || 'testnet')
const RPC_URL = process.env.RPC_URL || process.env.NEXT_PUBLIC_RPC_URL || network.rpcUrl

let cached: rpc.Server | undefined

export function rpcUrl(): string {
  return RPC_URL
}

export function getRpcServer(): rpc.Server {
  if (!cached) cached = new rpc.Server(RPC_URL, { allowHttp: RPC_URL.startsWith('http://') })
  return cached
}

export async function rpcHead(): Promise<{ ledger: number; latencyMs: number }> {
  const started = Date.now()
  const res = await withRpcRetry(() => getRpcServer().getLatestLedger())
  return { ledger: Number(res.sequence), latencyMs: Date.now() - started }
}

/** Soroban testnet RPC drops requests now and then; retry read-only calls a few times. */
export async function withRpcRetry<T>(fn: () => Promise<T>, attempts = 12): Promise<T> {
  let lastError: unknown
  for (let attempt = 0; attempt < attempts; attempt++) {
    try {
      return await fn()
    } catch (err) {
      lastError = err
      if (attempt < attempts - 1) await new Promise((resolve) => setTimeout(resolve, 300 + 150 * attempt + Math.floor(Math.random() * 250)))
    }
  }
  throw lastError
}
