/**
 * Transaction pipeline (AP-042): one path for every value-moving action.
 * build/simulate -> wallet sign -> submit -> poll -> typed result/error.
 * The pure reducer is unit-tested; the network part wraps the SDK's
 * AssembledTransaction.signAndSend with a watcher for the transaction hash.
 */
import type { AssembledTransaction } from '@stellar/stellar-sdk/contract'
import { deskError, errorMessage } from '@apstar/shared/errors'

export type TxStage = 'idle' | 'simulating' | 'signing' | 'submitting' | 'polling' | 'success' | 'pending' | 'failed'

export interface TxState {
  stage: TxStage
  hash: string | null
  error: string | null
  message: string | null
}

export const initialTxState: TxState = { stage: 'idle', hash: null, error: null, message: null }

export type TxAction =
  | { type: 'start' }
  | { type: 'stage'; stage: 'simulating' | 'signing' | 'submitting' | 'polling' }
  | { type: 'submitted'; hash: string }
  | { type: 'confirmed'; hash?: string | null }
  | { type: 'pending'; hash?: string | null; message?: string }
  | { type: 'failed'; error: string; hash?: string | null }
  | { type: 'reset' }

export function txReducer(state: TxState, action: TxAction): TxState {
  switch (action.type) {
    case 'start':
      return { stage: 'simulating', hash: null, error: null, message: 'Simulating transaction…' }
    case 'stage':
      return {
        ...state,
        stage: action.stage,
        error: null,
        message:
          action.stage === 'signing'
            ? 'Waiting for wallet signature…'
            : action.stage === 'submitting'
              ? 'Submitting to testnet…'
              : 'Waiting for the ledger to confirm…',
      }
    case 'submitted':
      return { stage: 'polling', hash: action.hash, error: null, message: 'Transaction submitted. Waiting for confirmation…' }
    case 'confirmed':
      return { stage: 'success', hash: action.hash ?? state.hash, error: null, message: 'Transaction confirmed.' }
    case 'pending':
      return {
        stage: 'pending',
        hash: action.hash ?? state.hash,
        error: null,
        message: action.message ?? 'Still pending. Check the explorer with this hash.',
      }
    case 'failed':
      return { stage: 'failed', hash: action.hash ?? state.hash, error: action.error, message: action.error }
    case 'reset':
      return initialTxState
    default:
      return state
  }
}

export interface WalletSigner {
  address: string
  signTransaction: (xdr: string) => Promise<{ signedTxXdr: string }>
  actionKind?: string
}

export interface TxOutcome<T> {
  state: TxState
  result: T | null
  hash: string | null
}

/** Map SDK / wallet failures to docs/02 §9 copy. */
export function mapTxError(err: unknown, actionKind?: string): string {
  const raw = err instanceof Error ? err.message : String(err)
  if (/Account not found/i.test(raw)) {
    return 'This wallet is not on testnet yet. Add testnet XLM to it, then try again.'
  }
  const codeMatch = raw.match(/#(\d+)/)
  if (codeMatch) {
    const code = Number(codeMatch[1])
    // The TUSDC transfer runs inside post_offer. Its token errors use the
    // Stellar Asset Contract codes, not the desk error codes: #10 = balance
    // too low, #13 = trustline missing.
    if (actionKind === 'postOffer') {
      if (code === 10) return 'Not enough TUSDC in this wallet to cover the offer principal.'
      if (code === 13) return 'This wallet has no TUSDC trustline. Add a TUSDC trustline and test TUSDC, then try again.'
    }
    const info = deskError(code)
    if (info.name !== 'Unknown') return errorMessage(info.code)
  }
  if (/declined|rejected|cancel|denied by user|user refused/i.test(raw)) return 'Signature request was rejected in your wallet.'
  if (/insufficient|underfunded|balance is not sufficient/i.test(raw)) return 'Insufficient balance for this transaction.'
  if (/stale|nav/i.test(raw) && /price|nav/i.test(raw)) return 'NAV is stale. Publishing a fresh NAV is required.'
  if (/unauthori[sz]ed|not authorized/i.test(raw)) return 'This wallet is not allowed to perform that action.'
  if (/timeout|timed out/i.test(raw)) return 'The network is slow. The transaction may still confirm.'
  if (/fetch failed|network error|ECONNREFUSED/i.test(raw)) return 'RPC is unreachable. Try again in a moment.'
  return raw.length > 0 ? raw : 'Transaction failed.'
}

function assertContractResult(result: unknown): void {
  if (result && typeof result === 'object' && 'isErr' in result && typeof (result as { isErr: () => boolean }).isErr === 'function') {
    const r = result as { isErr: () => boolean; unwrapErr?: () => { message?: string } }
    if (r.isErr()) {
      const message = r.unwrapErr?.().message ?? 'Contract rejected the call'
      throw new Error(message)
    }
  }
}

function isPendingError(err: unknown): boolean {
  const name = err instanceof Error ? err.constructor.name : ''
  return /StillPending|Timeout/i.test(name) || /still pending|timed out/i.test(err instanceof Error ? err.message : String(err))
}

/**
 * Run one assembled transaction through the single audited path.
 * The callback receives each reducer state so UI hooks can show progress.
 */
export async function runTransaction<T>(
  assembled: AssembledTransaction<T>,
  signer: WalletSigner,
  onState?: (state: TxState) => void,
): Promise<TxOutcome<T>> {
  let state = txReducer(initialTxState, { type: 'start' })
  const emit = (next: TxState) => {
    state = next
    onState?.(next)
  }
  emit(state)
  try {
    emit(txReducer(state, { type: 'stage', stage: 'signing' }))
    const watcher = {
      onSubmitted: (response?: { hash?: string }) => {
        if (response?.hash) emit(txReducer(state, { type: 'submitted', hash: response.hash }))
      },
      onProgress: () => {
        if (state.stage === 'polling') emit(txReducer(state, { type: 'stage', stage: 'polling' }))
      },
    }
    const sent = await assembled.signAndSend({
      force: true,
      watcher: watcher as never,
      signTransaction: async (xdr: string) => {
        const signed = await signer.signTransaction(xdr)
        emit(txReducer(state, { type: 'stage', stage: 'submitting' }))
        return signed
      },
    })
    const hash = sent.sendTransactionResponse?.hash ?? state.hash
    if (hash && state.stage !== 'polling') emit(txReducer(state, { type: 'submitted', hash }))
    assertContractResult(sent.result)
    emit(txReducer(state, { type: 'confirmed', hash }))
    return { state, result: sent.result as T, hash: hash ?? null }
  } catch (err) {
    const hash = state.hash
    if (isPendingError(err)) {
      const next = txReducer(state, { type: 'pending', hash })
      emit(next)
      return { state: next, result: null, hash }
    }
    const next = txReducer(state, { type: 'failed', error: mapTxError(err, signer.actionKind), hash })
    emit(next)
    return { state: next, result: null, hash }
  }
}
