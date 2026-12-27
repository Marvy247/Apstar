import { and, asc, desc, eq, gt, inArray, sql } from 'drizzle-orm'
import { getDb } from './index'
import {
  contracts,
  events,
  evidence,
  indexerState,
  navPrices,
  offers,
  parties,
  trades,
  type HoldRow,
} from './schema'

export type OfferRow = typeof offers.$inferSelect
export type TradeRow = typeof trades.$inferSelect
export type EventRow = typeof events.$inferSelect
export type NavPriceRow = typeof navPrices.$inferSelect
export type EvidenceRow = typeof evidence.$inferSelect
export type ContractRow = typeof contracts.$inferSelect
export type PartyRow = typeof parties.$inferSelect
export type IndexerStateRow = typeof indexerState.$inferSelect

function db() {
  const instance = getDb()
  if (!instance) throw new Error('DATABASE_URL is not configured')
  return instance
}

// ---- reads ----

export interface OfferQuery {
  collateral?: string
  cash?: string
  sort?: 'rate_asc' | 'rate_desc' | 'size_desc' | 'expiry_asc'
  limit: number
  cursor?: bigint
}

export async function listOffers(opts: OfferQuery): Promise<OfferRow[]> {
  const conditions = [eq(offers.status, 'Open')]
  if (opts.collateral) conditions.push(eq(offers.collateralToken, opts.collateral))
  if (opts.cash) conditions.push(eq(offers.cashToken, opts.cash))
  if (opts.cursor !== undefined) conditions.push(gt(offers.offerId, opts.cursor))
  const order =
    opts.sort === 'rate_asc'
      ? asc(offers.rateBps)
      : opts.sort === 'size_desc'
        ? desc(offers.principalMax)
        : opts.sort === 'expiry_asc'
          ? asc(offers.expiryTs)
          : desc(offers.rateBps)
  return db()
    .select()
    .from(offers)
    .where(and(...conditions))
    .orderBy(order, asc(offers.offerId))
    .limit(opts.limit)
}

export interface TradeQuery {
  party?: string
  status?: string[]
  role?: 'lender' | 'borrower'
  limit: number
  cursor?: bigint
}

export async function listTrades(opts: TradeQuery): Promise<TradeRow[]> {
  const conditions = []
  if (opts.party) {
    const column = opts.role === 'borrower' ? trades.borrower : opts.role === 'lender' ? trades.lender : undefined
    conditions.push(column ? eq(column, opts.party) : sql`(${trades.borrower} = ${opts.party} or ${trades.lender} = ${opts.party})`)
  }
  if (opts.status?.length) conditions.push(inArray(trades.status, opts.status))
  if (opts.cursor !== undefined) conditions.push(gt(trades.tradeId, opts.cursor))
  return db()
    .select()
    .from(trades)
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(desc(trades.openTs), asc(trades.tradeId))
    .limit(opts.limit)
}

export async function getTradeById(tradeId: bigint): Promise<TradeRow | null> {
  const rows = await db().select().from(trades).where(eq(trades.tradeId, tradeId)).limit(1)
  return rows[0] ?? null
}

export async function getOfferById(offerId: bigint): Promise<OfferRow | null> {
  const rows = await db().select().from(offers).where(eq(offers.offerId, offerId)).limit(1)
  return rows[0] ?? null
}

export async function getEventsForTrade(tradeId: bigint): Promise<EventRow[]> {
  return db().select().from(events).where(eq(events.tradeId, tradeId)).orderBy(desc(events.ledger), desc(events.eventIndex))
}

export async function getRecentEvents(limit = 50): Promise<EventRow[]> {
  return db().select().from(events).orderBy(desc(events.ledger), desc(events.eventIndex)).limit(limit)
}

export async function getNavHistory(asset: string, limit = 50): Promise<NavPriceRow[]> {
  return db().select().from(navPrices).where(eq(navPrices.asset, asset)).orderBy(desc(navPrices.ts)).limit(limit)
}

export async function getLatestNav(asset: string): Promise<NavPriceRow | null> {
  const rows = await getNavHistory(asset, 1)
  return rows[0] ?? null
}

export async function getStats() {
  const [row] = await db()
    .select({
      offersOpen: sql<number>`(select count(*)::int from ${offers} where ${offers.status} = 'Open' and ${offers.expiryTs} > extract(epoch from now())::bigint)`,
      tradesOpen: sql<number>`(select count(*)::int from ${trades} where ${trades.status} in ('Open','MarginCalled'))`,
      principalOpen: sql<string>`(select coalesce(sum(${trades.principal}), 0)::text from ${trades} where ${trades.status} in ('Open','MarginCalled'))`,
      collateralOpen: sql<string>`(select coalesce(sum(${trades.collateralAmount}), 0)::text from ${trades} where ${trades.status} in ('Open','MarginCalled'))`,
      volumeTotal: sql<string>`(select coalesce(sum(${trades.principal}), 0)::text from ${trades})`,
      interestPaid: sql<string>`(select coalesce(sum(${trades.interestPaid}), 0)::text from ${trades})`,
      feesPaid: sql<string>`(select coalesce(sum(${trades.feePaid}), 0)::text from ${trades})`,
      // Principal-weighted average rate of open trades (the UI labels it “Weighted rate”).
      avgRateBps: sql<number>`coalesce((select round(sum(${trades.rateBps}::numeric * ${trades.principal}::numeric) / nullif(sum(${trades.principal}::numeric), 0))::int from ${trades} where ${trades.status} in ('Open','MarginCalled')), 0)`,
    })
    .from(sql`(select 1) as _one`)
  return row
}

export async function getEvidenceRows(): Promise<EvidenceRow[]> {
  return db().select().from(evidence)
}

export async function getContractRows(): Promise<ContractRow[]> {
  return db().select().from(contracts)
}

export async function getParties(): Promise<PartyRow[]> {
  return db().select().from(parties)
}

export async function getIndexerState(): Promise<IndexerStateRow | null> {
  const rows = await db().select().from(indexerState).where(eq(indexerState.id, 1)).limit(1)
  return rows[0] ?? null
}

// ---- writes (indexer / scripts) ----

export async function insertEventRow(row: typeof events.$inferInsert): Promise<boolean> {
  const inserted = await db()
    .insert(events)
    .values(row)
    .onConflictDoNothing({ target: [events.txHash, events.eventIndex] })
    .returning({ txHash: events.txHash })
  return inserted.length > 0
}

export async function upsertOfferRow(row: typeof offers.$inferInsert): Promise<void> {
  await db()
    .insert(offers)
    .values(row)
    .onConflictDoUpdate({
      target: offers.offerId,
      set: {
        maker: row.maker,
        cashToken: row.cashToken,
        collateralToken: row.collateralToken,
        principalMax: row.principalMax,
        principalRemaining: row.principalRemaining,
        minFill: row.minFill,
        rateBps: row.rateBps,
        haircutBps: row.haircutBps,
        termSecs: row.termSecs,
        expiryTs: row.expiryTs,
        postedTs: row.postedTs,
        status: row.status,
        lastLedger: row.lastLedger,
        updatedAt: new Date(),
      },
    })
}

export async function upsertTradeRow(row: typeof trades.$inferInsert): Promise<void> {
  await db()
    .insert(trades)
    .values(row)
    .onConflictDoUpdate({
      target: trades.tradeId,
      set: {
        offerId: row.offerId,
        lender: row.lender,
        borrower: row.borrower,
        cashToken: row.cashToken,
        collateralToken: row.collateralToken,
        principal: row.principal,
        collateralAmount: row.collateralAmount,
        rateBps: row.rateBps,
        haircutBps: row.haircutBps,
        maintenanceBps: row.maintenanceBps,
        navOpen: row.navOpen,
        navDecimals: row.navDecimals,
        cashDecimals: row.cashDecimals,
        collateralDecimals: row.collateralDecimals,
        openTs: row.openTs,
        lastAccrualTs: row.lastAccrualTs,
        maturityTs: row.maturityTs,
        status: row.status,
        marginDeadlineTs: row.marginDeadlineTs,
        interestPaid: row.interestPaid,
        feePaid: row.feePaid,
        holds: row.holds,
        closedTs: row.closedTs,
        lastTx: row.lastTx,
        lastLedger: row.lastLedger,
        updatedAt: new Date(),
      },
    })
}

export async function insertNavPriceRow(row: typeof navPrices.$inferInsert): Promise<boolean> {
  const inserted = await db()
    .insert(navPrices)
    .values(row)
    .onConflictDoNothing({ target: [navPrices.asset, navPrices.ts] })
    .returning({ id: navPrices.id })
  return inserted.length > 0
}

export async function upsertContractRow(row: typeof contracts.$inferInsert): Promise<void> {
  await db()
    .insert(contracts)
    .values(row)
    .onConflictDoUpdate({
      target: contracts.id,
      set: { alias: row.alias, wasmHash: row.wasmHash, deployTx: row.deployTx, deployedLedger: row.deployedLedger },
    })
}

export async function upsertPartyRow(row: typeof parties.$inferInsert): Promise<void> {
  await db()
    .insert(parties)
    .values(row)
    .onConflictDoUpdate({ target: parties.address, set: { label: row.label, role: row.role, notes: row.notes } })
}

export async function updateEvidenceRow(key: string, status: 'success' | 'failed', detail: string): Promise<void> {
  await db()
    .update(evidence)
    .set({ checkStatus: status, checkDetail: detail, checkedAt: new Date() })
    .where(eq(evidence.key, key))
}

export async function saveIndexerState(state: {
  lastLedger: number
  cursor: string | null
  lastError?: string | null
}): Promise<void> {
  const existing = await getIndexerState()
  if (existing) {
    await db()
      .update(indexerState)
      .set({ lastLedger: state.lastLedger, cursor: state.cursor, lastRunAt: new Date(), lastError: state.lastError ?? null })
      .where(eq(indexerState.id, 1))
  } else {
    await db().insert(indexerState).values({
      id: 1,
      lastLedger: state.lastLedger,
      cursor: state.cursor,
      lastRunAt: new Date(),
      lastError: state.lastError ?? null,
    })
  }
}

export type { HoldRow }
