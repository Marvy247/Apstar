import { sql } from 'drizzle-orm'
import {
  bigint,
  bigserial,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  unique,
} from 'drizzle-orm/pg-core'

/** Drizzle schema mirroring docs/06-backend-api-indexer.md §3.1. */

export interface HoldRow {
  index?: number
  beneficiary: string
  benefitLabel?: string
  fallback: string
  amount: string
  since: number
  timeoutSecs: number
}

const amount = (name: string) => numeric(name, { precision: 38, scale: 0 })

export const contracts = pgTable('contracts', {
  id: text('id').primaryKey(),
  alias: text('alias').notNull(),
  network: text('network').notNull().default('testnet'),
  wasmHash: text('wasm_hash'),
  deployTx: text('deploy_tx'),
  deployedLedger: integer('deployed_ledger'),
  deployedAt: timestamp('deployed_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
})

export const offers = pgTable(
  'offers',
  {
    offerId: bigint('offer_id', { mode: 'bigint' }).primaryKey(),
    maker: text('maker').notNull(),
    cashToken: text('cash_token').notNull(),
    collateralToken: text('collateral_token').notNull(),
    principalMax: amount('principal_max').notNull(),
    principalRemaining: amount('principal_remaining').notNull(),
    minFill: amount('min_fill').notNull().default('0'),
    rateBps: integer('rate_bps').notNull(),
    haircutBps: integer('haircut_bps').notNull(),
    termSecs: bigint('term_secs', { mode: 'bigint' }).notNull(),
    expiryTs: bigint('expiry_ts', { mode: 'bigint' }).notNull(),
    postedTs: bigint('posted_ts', { mode: 'bigint' }).notNull(),
    status: text('status').notNull(),
    postedTx: text('posted_tx').notNull(),
    lastLedger: integer('last_ledger').notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('offers_open_idx').on(t.status, t.rateBps, t.expiryTs),
    index('offers_maker_idx').on(t.maker),
  ],
)

export const trades = pgTable(
  'trades',
  {
    tradeId: bigint('trade_id', { mode: 'bigint' }).primaryKey(),
    offerId: bigint('offer_id', { mode: 'bigint' }).notNull().references(() => offers.offerId),
    lender: text('lender').notNull(),
    borrower: text('borrower').notNull(),
    cashToken: text('cash_token').notNull(),
    collateralToken: text('collateral_token').notNull(),
    principal: amount('principal').notNull(),
    collateralAmount: amount('collateral_amount').notNull(),
    rateBps: integer('rate_bps').notNull(),
    haircutBps: integer('haircut_bps').notNull(),
    maintenanceBps: integer('maintenance_bps').notNull(),
    navOpen: amount('nav_open').notNull(),
    navDecimals: integer('nav_decimals').notNull(),
    cashDecimals: integer('cash_decimals').notNull(),
    collateralDecimals: integer('collateral_decimals').notNull(),
    openTs: bigint('open_ts', { mode: 'bigint' }).notNull(),
    lastAccrualTs: bigint('last_accrual_ts', { mode: 'bigint' }).notNull(),
    maturityTs: bigint('maturity_ts', { mode: 'bigint' }).notNull(),
    status: text('status').notNull(),
    marginDeadlineTs: bigint('margin_deadline_ts', { mode: 'bigint' }).notNull(),
    interestPaid: amount('interest_paid').notNull().default('0'),
    feePaid: amount('fee_paid').notNull().default('0'),
    holds: jsonb('holds').$type<HoldRow[]>().notNull().default(sql`'[]'::jsonb`),
    closedTs: bigint('closed_ts', { mode: 'bigint' }).notNull(),
    openedTx: text('opened_tx'),
    lastTx: text('last_tx'),
    lastLedger: integer('last_ledger').notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('trades_party_idx').on(t.borrower, t.lender, t.status),
    index('trades_status_idx').on(t.status, t.maturityTs),
  ],
)

export const events = pgTable(
  'events',
  {
    txHash: text('tx_hash').notNull(),
    eventIndex: integer('event_index').notNull(),
    ledger: integer('ledger').notNull(),
    ts: bigint('ts', { mode: 'bigint' }).notNull(),
    contractId: text('contract_id').notNull(),
    kind: text('kind').notNull(),
    offerId: bigint('offer_id', { mode: 'bigint' }),
    tradeId: bigint('trade_id', { mode: 'bigint' }),
    payload: jsonb('payload').$type<Record<string, unknown>>().notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.txHash, t.eventIndex] }),
    index('events_trade_idx').on(t.tradeId, t.ledger),
    index('events_ledger_idx').on(t.ledger),
  ],
)

export const navPrices = pgTable(
  'nav_prices',
  {
    id: bigserial('id', { mode: 'bigint' }).primaryKey(),
    asset: text('asset').notNull(),
    price: amount('price').notNull(),
    navDecimals: integer('nav_decimals').notNull(),
    ts: bigint('ts', { mode: 'bigint' }).notNull(),
    source: text('source').notNull().default('demo'),
    txHash: text('tx_hash').notNull(),
    ledger: integer('ledger').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique('nav_prices_asset_ts_key').on(t.asset, t.ts)],
)

export const indexerState = pgTable('indexer_state', {
  id: smallint('id').primaryKey().default(1),
  lastLedger: integer('last_ledger').notNull(),
  cursor: text('cursor'),
  lastRunAt: timestamp('last_run_at', { withTimezone: true }).notNull().defaultNow(),
  lastError: text('last_error'),
})

export const evidence = pgTable('evidence', {
  key: text('key').primaryKey(),
  txHash: text('tx_hash').notNull(),
  description: text('description').notNull(),
  category: text('category').notNull(),
  ledger: integer('ledger'),
  checkedAt: timestamp('checked_at', { withTimezone: true }),
  checkStatus: text('check_status').notNull().default('unchecked'),
  checkDetail: text('check_detail'),
})

export const parties = pgTable('parties', {
  address: text('address').primaryKey(),
  label: text('label').notNull(),
  role: text('role').notNull(),
  notes: text('notes'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
})
