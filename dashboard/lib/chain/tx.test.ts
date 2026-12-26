import { describe, expect, it } from 'vitest'
import { initialTxState, mapTxError, runTransaction, txReducer, type TxState } from './tx'

describe('tx state machine', () => {
  it('moves through simulating → signing → submitting → polling → success', () => {
    let s: TxState = txReducer(initialTxState, { type: 'start' })
    expect(s.stage).toBe('simulating')
    s = txReducer(s, { type: 'stage', stage: 'signing' })
    expect(s.stage).toBe('signing')
    s = txReducer(s, { type: 'stage', stage: 'submitting' })
    s = txReducer(s, { type: 'submitted', hash: 'a'.repeat(64) })
    expect(s).toMatchObject({ stage: 'polling', hash: 'a'.repeat(64) })
    s = txReducer(s, { type: 'confirmed' })
    expect(s).toMatchObject({ stage: 'success', hash: 'a'.repeat(64), error: null })
  })

  it('keeps the hash on timeout as pending', () => {
    let s = txReducer(initialTxState, { type: 'start' })
    s = txReducer(s, { type: 'submitted', hash: 'b'.repeat(64) })
    s = txReducer(s, { type: 'pending' })
    expect(s).toMatchObject({ stage: 'pending', hash: 'b'.repeat(64), error: null })
  })

  it('maps failures and resets', () => {
    let s = txReducer(txReducer(initialTxState, { type: 'start' }), { type: 'failed', error: 'nope', hash: 'c'.repeat(64) })
    expect(s).toMatchObject({ stage: 'failed', error: 'nope', hash: 'c'.repeat(64) })
    s = txReducer(s, { type: 'reset' })
    expect(s).toEqual(initialTxState)
  })
})

describe('mapTxError', () => {
  it('maps wallet rejection', () => {
    expect(mapTxError(new Error('User declined access'))).toMatch(/rejected/i)
  })

  it('maps desk error codes from contract errors', () => {
    expect(mapTxError(new Error('HostError: Error(Contract, #15)'))).toMatch(/NAV is stale/i)
    expect(mapTxError(new Error('HostError: Error(Contract, #19)'))).toMatch(/no longer open/i)
  })

  it('maps RPC failure', () => {
    expect(mapTxError(new Error('fetch failed'))).toMatch(/RPC is unreachable/i)
  })
})

describe('runTransaction', () => {
  const signer = { address: 'G'.padEnd(56, 'A'), signTransaction: async (xdr: string) => ({ signedTxXdr: xdr }) }

  it('returns success and emits a success state', async () => {
    const states: string[] = []
    const fake = {
      signAndSend: async (opts: { watcher?: { onSubmitted?: (r: { hash: string }) => void }; signTransaction?: (xdr: string) => Promise<unknown> }) => {
        opts.watcher?.onSubmitted?.({ hash: 'd'.repeat(64) })
        await opts.signTransaction?.('xdr')
        return { sendTransactionResponse: { hash: 'd'.repeat(64) }, result: { ok: true } }
      },
    }
    const outcome = await runTransaction(fake as never, signer, (s) => states.push(s.stage))
    expect(outcome.state.stage).toBe('success')
    expect(outcome.hash).toBe('d'.repeat(64))
    expect(states).toContain('signing')
    expect(states).toContain('polling')
  })

  it('returns pending with the hash when the poll times out', async () => {
    class TransactionStillPendingError extends Error {}
    const fake = {
      signAndSend: async (opts: { watcher?: { onSubmitted?: (r: { hash: string }) => void } }) => {
        opts.watcher?.onSubmitted?.({ hash: 'e'.repeat(64) })
        throw new TransactionStillPendingError('still pending')
      },
    }
    const outcome = await runTransaction(fake as never, signer)
    expect(outcome.state.stage).toBe('pending')
    expect(outcome.hash).toBe('e'.repeat(64))
  })

  it('fails when the contract returns Err', async () => {
    const fake = {
      signAndSend: async () => ({
        sendTransactionResponse: { hash: 'f'.repeat(64) },
        result: { isErr: () => true, unwrapErr: () => ({ message: 'Error(Contract, #22)' }) },
      }),
    }
    const outcome = await runTransaction(fake as never, signer)
    expect(outcome.state.stage).toBe('failed')
    expect(outcome.state.error).toMatch(/healthy/i)
  })
})
