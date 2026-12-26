/**
 * Zod schemas for the read API (docs/06-backend-api-indexer.md §5) and event
 * payloads. Amounts are always non-negative decimal strings; JS numbers are
 * rejected for amounts.
 */
import { z } from 'zod'

// ---- primitives ----

/** Non-negative integer amount as a decimal string, e.g. "1000000000000". */
export const amountString = z
  .string()
  .regex(/^(0|[1-9]\d*)$/, 'expected a non-negative decimal integer string')

/** u64/u32 that may arrive as a JSON number or a stringified bigint. */
export const uintLike = z.union([z.number().int().nonnegative(), amountString])

export const hex64 = z.string().regex(/^[0-9a-f]{64}$/, 'expected 64 lowercase hex characters')
export const txHash = hex64
export const accountId = z.string().regex(/^G[A-Z2-7]{55}$/, 'expected a G... Stellar account address')
export const contractId = z.string().regex(/^C[A-Z2-7]{55}$/, 'expected a C... Stellar contract address')
export const strkey = z.string().regex(/^[GC][A-Z2-7]{55}$/, 'expected a G... or C... Stellar address')

export const bps = z.number().int().min(0).max(10_000)
export const nonNegativeInt = z.number().int().nonnegative()
export const unixSeconds = z.number().int().nonnegative()

/** SEP-40 asset: symbol string or the Soroban enum object. */
export const assetSchema = z.union([
  z.string().min(1),
  z.object({ Other: z.string().min(1) }),
  z.object({ Stellar: strkey }),
])

export const offerStatusSchema = z.enum(['Open', 'Cancelled', 'Filled'])
export const tradeStatusSchema = z.enum(['Open', 'MarginCalled', 'Closed', 'Defaulted'])

// ---- API envelopes ----

export const apiMetaSchema = z.object({
  source: z.enum(['fixture', 'chain']).optional(),
  ledger: nonNegativeInt,
  indexedAt: z.union([z.string().min(1), nonNegativeInt]).optional(),
  stale: z.boolean().optional(),
  demo: z.boolean().optional(),
  nextCursor: z.string().nullable().optional(),
  rpcError: z.boolean().optional(),
})

export const apiErrorSchema = z.object({
  error: z.object({
    code: z.string().min(1),
    message: z.string().min(1),
    details: z.record(z.string(), z.unknown()).optional(),
  }),
})

export const tokenRefSchema = z.object({
  token: strkey,
  code: z.string().min(1),
  decimals: z.number().int().min(0).max(18),
})

export const navReadingSchema = z.object({
  price: amountString,
  decimals: z.number().int().min(0).max(30),
  timestamp: unixSeconds,
  ageSecs: nonNegativeInt.optional(),
  stale: z.boolean().optional(),
})

// ---- book ----

export const bookOfferSchema = z.object({
  offerId: amountString,
  maker: strkey,
  makerLabel: z.string().optional(),
  cash: tokenRefSchema,
  collateral: tokenRefSchema,
  principalMax: amountString,
  principalRemaining: amountString,
  minFill: amountString,
  rateBps: bps,
  haircutBps: bps,
  termSecs: uintLike,
  expiryTs: unixSeconds,
  status: offerStatusSchema,
  nav: navReadingSchema.optional(),
  example: z
    .object({
      principal: amountString,
      collateralRequired: amountString,
    })
    .optional(),
})

export const bookResponseSchema = z.object({
  data: z.array(bookOfferSchema),
  meta: apiMetaSchema,
})

// ---- trades and quote ----

export const holdSchema = z.object({
  index: nonNegativeInt.optional(),
  beneficiary: strkey,
  beneficiaryLabel: z.string().optional(),
  fallback: strkey,
  amount: amountString,
  since: unixSeconds,
  timeoutSecs: uintLike,
  reason: z.string().optional(),
})

export const tradeRowSchema = z.object({
  tradeId: amountString,
  offerId: amountString,
  lender: strkey,
  lenderLabel: z.string().optional(),
  borrower: strkey,
  borrowerLabel: z.string().optional(),
  cashToken: strkey,
  collateralToken: strkey,
  principal: amountString,
  collateralAmount: amountString,
  rateBps: bps,
  haircutBps: bps,
  maintenanceBps: bps.optional(),
  navOpen: amountString,
  navDecimals: z.number().int().min(0).max(30),
  openTs: unixSeconds,
  lastAccrualTs: unixSeconds,
  maturityTs: unixSeconds,
  status: tradeStatusSchema,
  marginDeadlineTs: unixSeconds.optional(),
  interestPaid: amountString.optional(),
  feePaid: amountString.optional(),
  holds: z.array(holdSchema).optional(),
  closedTs: unixSeconds.optional(),
})

export const quoteSchema = z.object({
  tradeId: amountString.optional(),
  status: tradeStatusSchema.optional(),
  principal: amountString.optional(),
  accruedInterest: amountString,
  fee: amountString,
  debt: amountString,
  collateralAmount: amountString.optional(),
  collateralValue: amountString,
  ratioBps: nonNegativeInt,
  requiredValue: amountString,
  topUpNeeded: amountString,
  nav: z.object({
    price: amountString,
    timestamp: unixSeconds,
    ageSecs: nonNegativeInt,
    stale: z.boolean(),
  }),
  maturityTs: unixSeconds.optional(),
  secondsToMaturity: nonNegativeInt.optional(),
  marginDeadlineTs: unixSeconds.optional(),
  navStale: z.boolean().optional(),
  canClose: z.boolean(),
  canMarginCall: z.boolean(),
  canTopUp: z.boolean(),
  canClaimDefault: z.boolean(),
  canRoll: z.boolean(),
  holds: z.array(holdSchema).optional(),
})

export const tradeEventSchema = z.object({
  txHash: txHash,
  ledger: nonNegativeInt.optional(),
  kind: z.string().min(1),
  ts: unixSeconds,
  payload: z.record(z.string(), z.unknown()),
})

export const tradeResponseSchema = z.object({
  data: z.object({
    trade: tradeRowSchema,
    quote: quoteSchema.nullable(),
    events: z.array(tradeEventSchema),
  }),
  meta: apiMetaSchema,
})

export const tradesResponseSchema = z.object({
  data: z.array(tradeRowSchema),
  meta: apiMetaSchema,
})

// ---- nav ----

export const navPointSchema = z.object({
  asset: z.string().min(1),
  price: amountString,
  decimals: z.number().int().min(0).max(30).optional(),
  timestamp: unixSeconds,
  ageSecs: nonNegativeInt.optional(),
  stale: z.boolean().optional(),
  source: z.string().optional(),
})

export const navHistoryPointSchema = z.object({
  asset: z.string().min(1),
  price: amountString,
  timestamp: unixSeconds,
})

export const productionFeedSchema = z.object({
  symbol: z.string().min(1),
  price: amountString.nullable(),
  timestamp: unixSeconds.nullable(),
  available: z.boolean(),
})

export const navResponseSchema = z.object({
  data: z.array(navPointSchema),
  history: z.array(navHistoryPointSchema),
  production: z
    .object({
      provider: z.string().min(1),
      feeds: z.array(productionFeedSchema),
    })
    .optional(),
  meta: apiMetaSchema,
})

// ---- stats ----

export const statsResponseSchema = z.object({
  data: z.object({
    offersOpen: nonNegativeInt,
    tradesOpen: nonNegativeInt,
    principalOpen: amountString,
    collateralOpen: amountString,
    volumeTotal: amountString.optional(),
    interestPaid: amountString.optional(),
    avgRateBps: bps.optional(),
    feesPaid: amountString.optional(),
    nav: amountString.optional(),
  }),
  meta: apiMetaSchema,
})

// ---- verify ----

export const verifyContractSchema = z.object({
  alias: z.string().min(1),
  id: z.string().nullable(),
  wasmHash: z.string().nullable(),
  matches: z.boolean(),
})

export const verifyEvidenceSchema = z.object({
  key: z.string().min(1),
  txHash: z.string().min(1),
  ledger: nonNegativeInt.nullable(),
  status: z.string().min(1),
  ok: z.boolean(),
})

export const verifyResponseSchema = z.object({
  data: z.object({
    network: z.string().min(1).optional(),
    checkedAt: z.string().optional(),
    contracts: z.array(verifyContractSchema),
    evidence: z.array(verifyEvidenceSchema),
    summary: z.object({
      total: nonNegativeInt,
      ok: nonNegativeInt,
      failed: nonNegativeInt,
    }),
  }),
  meta: apiMetaSchema.optional(),
})

export type BookOffer = z.infer<typeof bookOfferSchema>
export type BookResponse = z.infer<typeof bookResponseSchema>
export type TradeRow = z.infer<typeof tradeRowSchema>
export type QuoteResponse = z.infer<typeof quoteSchema>
export type TradeResponse = z.infer<typeof tradeResponseSchema>
export type NavResponse = z.infer<typeof navResponseSchema>
export type StatsResponse = z.infer<typeof statsResponseSchema>
export type VerifyResponse = z.infer<typeof verifyResponseSchema>
export type HoldRow = z.infer<typeof holdSchema>
