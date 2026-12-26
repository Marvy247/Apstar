import { describe, expect, it } from 'vitest'
import { xdr } from '@stellar/stellar-sdk'
import { decodeEvent, decodeTopicName, extractEntityIds, jsonSafe } from './decode'

describe('decode helpers', () => {
  it('reads the event name from a symbol topic', () => {
    expect(decodeTopicName(xdr.ScVal.scvSymbol('offer_posted'))).toBe('offer_posted')
    expect(decodeTopicName(undefined)).toBe('')
  })

  it('returns null for events without usable topics', () => {
    expect(decodeEvent({ topic: [], value: xdr.ScVal.scvVoid() }, 0)).toBeNull()
    expect(decodeEvent({ topic: [xdr.ScVal.scvSymbol('apstar')], value: xdr.ScVal.scvVoid() }, 0)).toBeNull()
  })

  it('decodes a valid desk event and keeps JSON-safe values', () => {
    const value = xdr.ScVal.scvMap([
      new xdr.ScMapEntry({ key: xdr.ScVal.scvSymbol('offer_id'), val: xdr.ScVal.scvU64(xdr.Uint64.fromString('7')) }),
      new xdr.ScMapEntry({ key: xdr.ScVal.scvSymbol('rate_bps'), val: xdr.ScVal.scvU32(525) }),
    ])
    const event = decodeEvent(
      {
        txHash: 'a'.repeat(64),
        ledger: 123,
        ledgerClosedAt: '2026-12-26T00:00:00Z',
        contractId: 'CDESK',
        topic: [xdr.ScVal.scvSymbol('apstar'), xdr.ScVal.scvSymbol('offer_cancelled'), xdr.ScVal.scvSymbol('1')],
        value,
      },
      1,
    )
    expect(event).not.toBeNull()
    expect(event!.kind).toBe('offer_cancelled')
    expect(event!.eventIndex).toBe(1)
    expect(event!.ledger).toBe(123)
    expect(event!.payload.offer_id).toBe('7')
    expect(event!.payload.rate_bps).toBe(525)
  })
})

describe('jsonSafe and entity ids', () => {
  it('converts bigint, buffers and nested maps', () => {
    expect(jsonSafe(10n)).toBe('10')
    expect(jsonSafe(Buffer.from([0xab, 0xcd]))).toBe('abcd')
    expect(jsonSafe(new Map([[1n, { a: 2n }]]))).toEqual({ '1': { a: '2' } })
    expect(jsonSafe([1n, null, undefined])).toEqual(['1', null, undefined])
  })

  it('extracts string, number and bigint ids', () => {
    expect(extractEntityIds({ offer_id: '12', trade_id: 3n })).toEqual({ offerId: 12n, tradeId: 3n })
    expect(extractEntityIds({ offer_id: 4, trade_id: 'x' })).toEqual({ offerId: 4n, tradeId: null })
    expect(extractEntityIds({})).toEqual({ offerId: null, tradeId: null })
  })
})
