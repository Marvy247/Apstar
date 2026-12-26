/**
 * Desk and oracle event names + payload schemas (docs/02-repo-mechanics.md §10).
 * Payload keys are the contract struct fields (snake_case). Amounts are decimal
 * strings; ids and u64 fields accept a number or a decimal string because the
 * decoder converts decoded bigints to strings before validation.
 */
import { z } from 'zod'
import {
  accountId,
  amountString,
  assetSchema,
  bps,
  hex64,
  nonNegativeInt,
  strkey,
  uintLike,
  unixSeconds,
} from './schemas'

const offerId = z.union([amountString, nonNegativeInt])
const tradeId = z.union([amountString, nonNegativeInt])
const holdCount = z.number().int().min(0).max(2)

export const EVENT_NAMES = [
  'initialized',
  'cash_set',
  'collateral_set',
  'offer_posted',
  'offer_cancelled',
  'trade_opened',
  'margin_called',
  'collateral_topped',
  'trade_closed',
  'trade_rolled',
  'trade_defaulted',
  'hold_released',
  'fee_set',
  'params_set',
  'paused',
  'upgraded',
  'price_set',
  'admin_changed',
] as const

export type EventName = (typeof EVENT_NAMES)[number]

export const initializedSchema = z.object({
  admin: strkey,
  fee_bps: bps,
  fee_recipient: strkey,
  max_nav_age_secs: uintLike,
})

export const cashSetSchema = z.object({
  token: strkey,
  decimals: z.number().int().min(0).max(18),
  enabled: z.boolean(),
})

export const collateralSetSchema = z.object({
  token: strkey,
  oracle: strkey,
  asset: assetSchema,
  maintenance_bps: bps,
  max_haircut_bps: bps,
  enabled: z.boolean(),
})

export const offerPostedSchema = z.object({
  offer_id: offerId,
  maker: strkey,
  cash_token: strkey,
  collateral_token: strkey,
  principal_max: amountString,
  min_fill: amountString,
  rate_bps: bps,
  haircut_bps: bps,
  term_secs: uintLike,
  expiry_ts: uintLike,
})

export const offerCancelledSchema = z.object({
  offer_id: offerId,
  maker: strkey,
  refund: amountString,
})

export const tradeOpenedSchema = z.object({
  trade_id: tradeId,
  offer_id: offerId,
  lender: strkey,
  borrower: strkey,
  principal: amountString,
  collateral_amount: amountString,
  nav: amountString,
  rate_bps: bps,
  haircut_bps: bps,
  maturity_ts: uintLike,
})

export const marginCalledSchema = z.object({
  trade_id: tradeId,
  nav: amountString,
  ratio_bps: nonNegativeInt,
  deadline_ts: uintLike,
})

export const collateralToppedSchema = z.object({
  trade_id: tradeId,
  amount: amountString,
  collateral_amount: amountString,
  ratio_bps: nonNegativeInt,
})

export const tradeClosedSchema = z.object({
  trade_id: tradeId,
  principal: amountString,
  interest: amountString,
  fee: amountString,
  nav: amountString,
  holds: holdCount,
})

export const tradeRolledSchema = z.object({
  trade_id: tradeId,
  old_rate_bps: bps,
  new_rate_bps: bps,
  interest_paid: amountString,
  fee_paid: amountString,
  maturity_ts: uintLike,
})

export const tradeDefaultedSchema = z.object({
  trade_id: tradeId,
  nav: amountString,
  debt: amountString,
  lender_collateral: amountString,
  borrower_excess: amountString,
  shortfall: amountString,
  holds: holdCount,
})

export const holdReleasedSchema = z.object({
  trade_id: tradeId,
  index: nonNegativeInt,
  beneficiary: strkey,
  amount: amountString,
  fallback_used: z.boolean(),
})

export const feeSetSchema = z.object({
  fee_bps: bps,
  fee_recipient: strkey,
})

export const paramsSetSchema = z.object({
  max_nav_age_secs: uintLike,
  grace_secs: uintLike,
  margin_deadline_secs: uintLike,
  hold_timeout_secs: uintLike,
  min_accrual_secs: uintLike,
})

export const pausedSchema = z.object({
  paused: z.boolean(),
})

export const upgradedSchema = z.object({
  new_wasm_hash: hex64,
  ledger: z.union([unixSeconds, amountString]),
})

export const priceSetSchema = z.object({
  asset: assetSchema,
  price: amountString,
  timestamp: uintLike,
  source: z.string().min(1),
})

export const adminChangedSchema = z.object({
  new_admin: accountId,
})

export const eventPayloadSchemas = {
  initialized: initializedSchema,
  cash_set: cashSetSchema,
  collateral_set: collateralSetSchema,
  offer_posted: offerPostedSchema,
  offer_cancelled: offerCancelledSchema,
  trade_opened: tradeOpenedSchema,
  margin_called: marginCalledSchema,
  collateral_topped: collateralToppedSchema,
  trade_closed: tradeClosedSchema,
  trade_rolled: tradeRolledSchema,
  trade_defaulted: tradeDefaultedSchema,
  hold_released: holdReleasedSchema,
  fee_set: feeSetSchema,
  params_set: paramsSetSchema,
  paused: pausedSchema,
  upgraded: upgradedSchema,
  price_set: priceSetSchema,
  admin_changed: adminChangedSchema,
} as const satisfies Record<EventName, z.ZodType>

export type EventPayloadMap = {
  [K in EventName]: z.infer<(typeof eventPayloadSchemas)[K]>
}

export type EventPayload = EventPayloadMap[EventName]

export function isDeskEventName(name: string): name is EventName {
  return (EVENT_NAMES as readonly string[]).includes(name)
}

/** Validate a decoded event payload; returns the parsed payload or null. */
export function parseEventPayload<K extends EventName>(name: K, payload: unknown): EventPayloadMap[K] | null {
  const result = eventPayloadSchemas[name].safeParse(payload)
  return result.success ? (result.data as EventPayloadMap[K]) : null
}
