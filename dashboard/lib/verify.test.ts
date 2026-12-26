import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'

const getTransaction = vi.fn()

vi.mock('@/lib/chain/rpc', () => ({
  getRpcServer: () => ({ getTransaction }),
  withRpcRetry: async (fn: () => Promise<unknown>) => fn(),
}))

import { readEvidenceFile, verifyTransactions } from './verify'

describe('evidence verification', () => {
  afterEach(() => {
    getTransaction.mockReset()
  })

  it('rejects a file without a transactions list', () => {
    const dir = mkdtempSync(join(tmpdir(), 'apstar-evidence-'))
    const path = join(dir, 'evidence.json')
    writeFileSync(path, JSON.stringify({ network: 'testnet' }))
    expect(() => readEvidenceFile(path)).toThrow(/no transactions list/)
  })

  it('reads a valid evidence file', () => {
    const dir = mkdtempSync(join(tmpdir(), 'apstar-evidence-'))
    const path = join(dir, 'evidence.json')
    writeFileSync(path, JSON.stringify({ network: 'testnet', transactions: [{ key: 'a', txHash: 'a'.repeat(64) }] }))
    expect(readEvidenceFile(path).transactions).toHaveLength(1)
  })

  it('marks only SUCCESS as ok and never trusts unchecked hashes', async () => {
    getTransaction.mockImplementation(async (hash: string) => {
      if (hash === 'a'.repeat(64)) return { status: 'SUCCESS', ledger: 10 }
      if (hash === 'b'.repeat(64)) return { status: 'FAILED' }
      throw new Error('rpc unavailable')
    })
    const rows = await verifyTransactions([
      { key: 'ok', txHash: 'a'.repeat(64) },
      { key: 'failed', txHash: 'b'.repeat(64) },
      { key: 'error', txHash: 'c'.repeat(64) },
      { key: 'bad-hash', txHash: 'not-a-hash' },
    ])
    expect(rows.map((r) => [r.key, r.ok, r.status])).toEqual([
      ['ok', true, 'SUCCESS'],
      ['failed', false, 'FAILED'],
      ['error', false, 'ERROR'],
      ['bad-hash', false, 'INVALID'],
    ])
    expect(rows[0].ledger).toBe(10)
    expect(rows[2].ledger).toBeNull()
  })
})
