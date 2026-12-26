import { describe, expect, it } from 'vitest'
import { parseEventPayload, isDeskEventName, EVENT_NAMES } from './events'
import {
  bookResponseSchema,
  quoteSchema,
  statsResponseSchema,
  tradeResponseSchema,
  verifyResponseSchema,
  navResponseSchema,
} from './schemas'

const MAKER = 'GBXKRVVE2VU63DMK34XNGPSDU4IFDZ34L3SJBF4ZNJH74UILCSJOIUYV'
const BORROWER = 'GDYYUU6ZPESM7BF7WVW6RF5KOLCFERTBWEKJ6SGTTFX7R5BHSUUS5N3M'
const TUSDC_SAC = 'CBNGH7APHBJHYG7J7SAO5QLOVYBLF6NDZZ5YRYERDWZX4ORFVPX6O7UY'
const TBILL_SAC = 'CDH5EF7AG4EB2GSDF7KWXAN6Y4WC755PRJJZ2REYVY2MNXHYXECMXN45'
const TX = 'a'.repeat(64)

const meta = { ledger: 1_234_567, indexedAt: '2026-12-26T10:00:00Z', stale: false, nextCursor: null }

describe('bookResponseSchema', () => {
  const valid = {
    data: [
      {
        offerId: '1',
        maker: MAKER,
        makerLabel: 'Demo lender',
        cash: { token: TUSDC_SAC, code: 'TUSDC', decimals: 7 },
        collateral: { token: TBILL_SAC, code: 'TBILL', decimals: 7 },
        principalMax: '1000000000000',
        principalRemaining: '1000000000000',
        minFill: '10000000000',
        rateBps: 525,
        haircutBps: 200,
        termSecs: 604800,
        expiryTs: 1767225600,
        status: 'Open',
        nav: { price: '100000000000000', decimals: 14, timestamp: 1767000000, ageSecs: 42, stale: false },
        example: { principal: '1000000000000', collateralRequired: '1020000000000' },
      },
    ],
    meta,
  }

  it('parses a valid book response', () => {
    const parsed = bookResponseSchema.parse(valid)
    expect(parsed.data[0].offerId).toBe('1')
    expect(parsed.data[0].example?.collateralRequired).toBe('1020000000000')
  })

  it('rejects missing required fields', () => {
    const bad = { data: [{ ...valid.data[0], principalMax: undefined }], meta }
    expect(bookResponseSchema.safeParse(bad).success).toBe(false)
  })

  it('rejects negative amounts and JS number amounts', () => {
    const negative = structuredClone(valid) as any
    negative.data[0].principalMax = '-1000000000000'
    expect(bookResponseSchema.safeParse(negative).success).toBe(false)

    const numeric = structuredClone(valid) as any
    numeric.data[0].principalMax = 1000000000000
    expect(bookResponseSchema.safeParse(numeric).success).toBe(false)

    const float = structuredClone(valid) as any
    float.data[0].principalMax = '1000.5'
    expect(bookResponseSchema.safeParse(float).success).toBe(false)
  })

  it('rejects an offer id that is not a string', () => {
    const bad = structuredClone(valid) as any
    bad.data[0].offerId = 1
    expect(bookResponseSchema.safeParse(bad).success).toBe(false)
  })
})

describe('trade and quote schemas', () => {
  const quote = {
    accruedInterest: '145833333',
    fee: '14583333',
    debt: '1000145833333',
    collateralValue: '989400000000',
    ratioBps: 9892,
    requiredValue: '1010147291667',
    topUpNeeded: '21388960482',
    nav: { price: '97000000000000', timestamp: 1767000600, ageSecs: 12, stale: false },
    canClose: true,
    canMarginCall: true,
    canTopUp: true,
    canClaimDefault: false,
    canRoll: false,
  }

  it('parses the worked-example quote', () => {
    const parsed = quoteSchema.parse(quote)
    expect(parsed.ratioBps).toBe(9892)
    expect(parsed.topUpNeeded).toBe('21388960482')
  })

  it('allows a null quote when RPC fails', () => {
    const response = {
      data: {
        trade: {
          tradeId: '1',
          offerId: '1',
          lender: MAKER,
          borrower: BORROWER,
          cashToken: TUSDC_SAC,
          collateralToken: TBILL_SAC,
          principal: '1000000000000',
          collateralAmount: '1020000000000',
          rateBps: 525,
          haircutBps: 200,
          maintenanceBps: 100,
          navOpen: '100000000000000',
          navDecimals: 14,
          openTs: 1767000000,
          lastAccrualTs: 1767000000,
          maturityTs: 1767604800,
          status: 'Open',
          marginDeadlineTs: 0,
          interestPaid: '0',
          feePaid: '0',
          holds: [],
          closedTs: 0,
        },
        quote: null,
        events: [{ txHash: TX, ledger: 1234567, kind: 'trade_opened', ts: 1767000000, payload: { principal: '1000000000000' } }],
      },
      meta: { ...meta, rpcError: true },
    }
    const parsed = tradeResponseSchema.parse(response)
    expect(parsed.data.quote).toBeNull()
    expect(parsed.meta.rpcError).toBe(true)
  })
})

describe('nav, stats and verify schemas', () => {
  it('parses a nav response', () => {
    const parsed = navResponseSchema.parse({
      data: [
        {
          asset: 'TBILL',
          price: '97000000000000',
          decimals: 14,
          timestamp: 1767000600,
          ageSecs: 12,
          stale: false,
          source: 'manual',
        },
      ],
      history: [{ asset: 'TBILL', price: '100000000000000', timestamp: 1766990000 }],
      production: { provider: 'RedStone', feeds: [{ symbol: 'USDY', price: null, timestamp: null, available: false }] },
      meta: { ledger: 1234567 },
    })
    expect(parsed.data[0].price).toBe('97000000000000')
  })

  it('parses stats and rejects negative counts', () => {
    const parsed = statsResponseSchema.parse({
      data: {
        offersOpen: 2,
        tradesOpen: 1,
        principalOpen: '1000000000000',
        collateralOpen: '1020000000000',
        volumeTotal: '1000000000000',
        interestPaid: '145833333',
        avgRateBps: 525,
        feesPaid: '14583333',
        nav: '100000000000000',
      },
      meta,
    })
    expect(parsed.data.offersOpen).toBe(2)
    expect(
      statsResponseSchema.safeParse({
        data: { offersOpen: -1, tradesOpen: 0, principalOpen: '0', collateralOpen: '0' },
        meta,
      }).success,
    ).toBe(false)
  })

  it('parses a verify response and rejects a non-boolean ok', () => {
    const parsed = verifyResponseSchema.parse({
      data: {
        network: 'testnet',
        checkedAt: '2026-12-29T15:00:00Z',
        contracts: [{ alias: 'apstar_desk', id: 'CDESK', wasmHash: null, matches: true }],
        evidence: [{ key: 'open_atomic_dvp', txHash: TX, ledger: 1234567, status: 'SUCCESS', ok: true }],
        summary: { total: 1, ok: 1, failed: 0 },
      },
    })
    expect(parsed.data.summary.ok).toBe(1)
    expect(
      verifyResponseSchema.safeParse({
        data: {
          contracts: [],
          evidence: [{ key: 'x', txHash: TX, ledger: 1, status: 'SUCCESS', ok: 'yes' }],
          summary: { total: 1, ok: 1, failed: 0 },
        },
      }).success,
    ).toBe(false)
  })
})

describe('event payload schemas', () => {
  it('knows all 18 event names and rejects unknown names', () => {
    expect(EVENT_NAMES).toHaveLength(18)
    expect(isDeskEventName('trade_opened')).toBe(true)
    expect(isDeskEventName('not_an_event')).toBe(false)
  })

  it('parses a trade_opened payload and rejects numeric amounts', () => {
    const payload = {
      trade_id: '1',
      offer_id: '1',
      lender: MAKER,
      borrower: BORROWER,
      principal: '1000000000000',
      collateral_amount: '1020000000000',
      nav: '100000000000000',
      rate_bps: 525,
      haircut_bps: 200,
      maturity_ts: '1767604800',
    }
    expect(parseEventPayload('trade_opened', payload)?.collateral_amount).toBe('1020000000000')
    expect(parseEventPayload('trade_opened', { ...payload, principal: 1000000000000 })).toBeNull()
    expect(parseEventPayload('trade_opened', { ...payload, borrower: 'not-an-address' })).toBeNull()
  })

  it('parses price_set with a string or enum asset', () => {
    expect(
      parseEventPayload('price_set', {
        asset: 'TBILL',
        price: '97000000000000',
        timestamp: '1767000600',
        source: 'manual',
      })?.price,
    ).toBe('97000000000000')
    expect(
      parseEventPayload('price_set', {
        asset: { Other: 'TBILL' },
        price: '97000000000000',
        timestamp: 1767000600,
        source: 'manual',
      }),
    ).not.toBeNull()
    expect(
      parseEventPayload('price_set', { asset: 'TBILL', price: '97000000000000', timestamp: 'x', source: 'manual' }),
    ).toBeNull()
  })

  it('parses hold_released, paused and fee_set', () => {
    expect(
      parseEventPayload('hold_released', {
        trade_id: 1,
        index: 0,
        beneficiary: BORROWER,
        amount: '1041388960482',
        fallback_used: false,
      }),
    ).not.toBeNull()
    expect(parseEventPayload('paused', { paused: true })).toEqual({ paused: true })
    expect(parseEventPayload('fee_set', { fee_bps: 1000, fee_recipient: MAKER })).not.toBeNull()
  })
})
