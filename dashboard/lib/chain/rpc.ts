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

export async function rpcHead(
  attempts = 2,
  timeoutMs = 2500,
): Promise<{ ledger: number; latencyMs: number }> {
  const started = Date.now()
  const res = await withRpcRetry(() => getRpcServer().getLatestLedger(), attempts, { timeoutMs })
  return { ledger: Number(res.sequence), latencyMs: Date.now() - started }
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    let settled = false
    const timer = setTimeout(() => {
      if (settled) return
      settled = true
      reject(new Error(`RPC timeout after ${timeoutMs}ms`))
    }, timeoutMs)
    promise.then(
      (value) => {
        if (settled) return
        settled = true
        clearTimeout(timer)
        resolve(value)
      },
      (err) => {
        if (settled) return
        settled = true
        clearTimeout(timer)
        reject(err)
      },
    )
  })
}

export interface RpcRetryOptions {
  /** Reject each attempt after this many milliseconds. */
  timeoutMs?: number
  /** Epoch milliseconds after which no new attempt starts. */
  deadline?: number
}

/** Soroban testnet RPC drops requests now and then; retry read-only calls a few times. */
export async function withRpcRetry<T>(fn: () => Promise<T>, attempts = 12, opts: RpcRetryOptions = {}): Promise<T> {
  let lastError: unknown
  for (let attempt = 0; attempt < attempts; attempt++) {
    if (opts.deadline !== undefined && Date.now() >= opts.deadline) {
      throw lastError ?? new Error('RPC deadline exceeded')
    }
    try {
      if (opts.timeoutMs) return await withTimeout(fn(), opts.timeoutMs)
      return await fn()
    } catch (err) {
      lastError = err
      if (attempt < attempts - 1) {
        const delay = 300 + 150 * attempt + Math.floor(Math.random() * 250)
        if (opts.deadline !== undefined && Date.now() + delay >= opts.deadline) throw err
        await new Promise((resolve) => setTimeout(resolve, delay))
      }
    }
  }
  throw lastError
}
