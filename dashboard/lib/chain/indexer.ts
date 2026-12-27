/**
 * Indexer worker (docs/06 §4.1): polls RPC getEvents, decodes and persists
 * events, then syncs the affected offer/trade rows from canonical contract
 * reads. Idempotent: events use (tx_hash, event_index) and all rows upsert.
 */
import { eq } from 'drizzle-orm'
import { getDb } from '@/lib/db'
import { events, indexerState, navPrices, offers, trades } from '@/lib/db/schema'
import { loadDeployment } from '@apstar/config'
import { decodeEvent, extractEntityIds, type DecodedEvent, type RawEventLike } from './decode'
import { getRpcServer, withRpcRetry } from './rpc'
import { readOffer, readTrade, type BoundOffer, type BoundTrade } from './reads'

export interface IndexerResult {
  processed: number
  newEvents: number
  affectedOffers: number
  affectedTrades: number
  lastLedger: number
}

const OFFER_STATUS = ['Open', 'Cancelled', 'Filled'] as const
const TRADE_STATUS = ['Open', 'MarginCalled', 'Closed', 'Defaulted'] as const

function statusName<T extends readonly string[]>(names: T, value: number): T[number] {
  return names[value] ?? names[0]
}

function offerRow(offer: BoundOffer, txHash: string, ledger: number) {
  return {
    offerId: BigInt(offer.id),
    maker: offer.maker,
    cashToken: offer.cash_token,
    collateralToken: offer.collateral_token,
    principalMax: BigInt(offer.principal_max).toString(),
    principalRemaining: BigInt(offer.principal_remaining).toString(),
    minFill: BigInt(offer.min_fill).toString(),
    rateBps: Number(offer.rate_bps),
    haircutBps: Number(offer.haircut_bps),
    termSecs: BigInt(offer.term_secs),
    expiryTs: BigInt(offer.expiry_ts),
    postedTs: BigInt(offer.posted_ts),
    status: statusName(OFFER_STATUS, Number(offer.status)),
    postedTx: txHash,
    lastLedger: ledger,
  }
}

function tradeRow(trade: BoundTrade, ledger: number) {
  return {
    tradeId: BigInt(trade.id),
    offerId: BigInt(trade.offer_id),
    lender: trade.lender,
    borrower: trade.borrower,
    cashToken: trade.cash_token,
    collateralToken: trade.collateral_token,
    principal: BigInt(trade.principal).toString(),
    collateralAmount: BigInt(trade.collateral_amount).toString(),
    rateBps: Number(trade.rate_bps),
    haircutBps: Number(trade.haircut_bps),
    maintenanceBps: Number(trade.maintenance_bps),
    navOpen: BigInt(trade.nav_open).toString(),
    navDecimals: Number(trade.nav_decimals),
    cashDecimals: Number(trade.cash_decimals),
    collateralDecimals: Number(trade.collateral_decimals),
    openTs: BigInt(trade.open_ts),
    lastAccrualTs: BigInt(trade.last_accrual_ts),
    maturityTs: BigInt(trade.maturity_ts),
    status: statusName(TRADE_STATUS, Number(trade.status)),
    marginDeadlineTs: BigInt(trade.margin_deadline_ts),
    interestPaid: BigInt(trade.interest_paid).toString(),
    feePaid: BigInt(trade.fee_paid).toString(),
    holds: (trade.holds ?? []).map((h, index) => ({
      index,
      beneficiary: h.beneficiary,
      fallback: h.fallback,
      amount: BigInt(h.amount).toString(),
      since: Number(h.since),
      timeoutSecs: Number(h.timeout_secs),
    })),
    closedTs: BigInt(trade.closed_ts),
    lastTx: '',
    lastLedger: ledger,
  }
}

export async function runIndexer(opts: { maxPages?: number } = {}): Promise<IndexerResult> {
  const db = getDb()
  if (!db) throw new Error('DATABASE_URL is not configured')
  const manifest = loadDeployment()
  const feedAsset = manifest.feeds.demo.asset
  const feedSymbol: string =
    'other' in feedAsset
      ? feedAsset.other
      : 'Other' in feedAsset
        ? feedAsset.Other
        : 'stellar' in feedAsset
          ? feedAsset.stellar
          : feedAsset.Stellar
  const server = getRpcServer()
  const maxPages = Math.min(Math.max(opts.maxPages ?? 10, 1), 10)

  const existing = await db.select().from(indexerState).where(eq(indexerState.id, 1)).limit(1)
  const startDefault = Number(
    process.env.INDEXER_START_LEDGER || Math.max(1, (manifest.deployLedger ?? 1) - 1000),
  )
  let lastLedger = existing[0]?.lastLedger ?? startDefault
  let cursor: string | null = existing[0]?.cursor ?? null

  const result: IndexerResult = {
    processed: 0,
    newEvents: 0,
    affectedOffers: 0,
    affectedTrades: 0,
    lastLedger,
  }

  for (let page = 0; page < maxPages; page++) {
    const request = cursor
      ? {
          cursor,
          filters: [{ type: 'contract' as const, contractIds: [manifest.contracts.desk.id, manifest.contracts.oracle.id] }],
          limit: 100,
        }
      : {
          startLedger: lastLedger + 1,
          filters: [{ type: 'contract' as const, contractIds: [manifest.contracts.desk.id, manifest.contracts.oracle.id] }],
          limit: 100,
        }
    const res = await withRpcRetry(() => server.getEvents(request))
    const rawEvents = res.events ?? []
    if (rawEvents.length === 0) {
      // No more events in this scan window. Drop the cursor so the catch-up
      // block below advances lastLedger to the chain head.
      cursor = null
      break
    }

    const decoded: DecodedEvent[] = []
    const perTxIndex = new Map<string, number>()
    for (const raw of rawEvents) {
      const txHash = (raw as unknown as RawEventLike).txHash ?? ''
      const idx = perTxIndex.get(txHash) ?? 0
      perTxIndex.set(txHash, idx + 1)
      const event = decodeEvent(raw as unknown as RawEventLike, idx)
      if (event) decoded.push(event)
    }

    const pageMax = Math.max(...rawEvents.map((e) => Number(e.ledger)), lastLedger)
    const offerIds = new Set<bigint>()
    const tradeIds = new Set<bigint>()
    const offerTx = new Map<bigint, string>()
    for (const event of decoded) {
      const ids = extractEntityIds(event.payload)
      if (ids.offerId !== null) {
        offerIds.add(ids.offerId)
        if (event.kind === 'offer_posted' && event.txHash) offerTx.set(ids.offerId, event.txHash)
      }
      if (ids.tradeId !== null) tradeIds.add(ids.tradeId)
    }

    const [offerRows, tradeRows] = await Promise.all([
      Promise.all(
        [...offerIds].map(async (id) => {
          try {
            const offer = await readOffer(id)
            return offer ? offerRow(offer, offerTx.get(id) ?? '', pageMax) : null
          } catch (err) {
            throw new Error(`offer ${id} read failed: ${(err as Error).message}`)
          }
        }),
      ),
      Promise.all(
        [...tradeIds].map(async (id) => {
          try {
            const trade = await readTrade(id)
            return trade ? tradeRow(trade, pageMax) : null
          } catch (err) {
            throw new Error(`trade ${id} read failed: ${(err as Error).message}`)
          }
        }),
      ),
    ])
    const validOffers = offerRows.filter((r): r is NonNullable<typeof r> => r !== null)
    const validTrades = tradeRows.filter((r): r is NonNullable<typeof r> => r !== null)

    await db.transaction(async (tx) => {
      for (const event of decoded) {
        const ids = extractEntityIds(event.payload)
        const inserted = await tx
          .insert(events)
          .values({
            txHash: event.txHash,
            eventIndex: event.eventIndex,
            ledger: event.ledger,
            ts: BigInt(event.ts),
            contractId: event.contractId,
            kind: event.kind,
            offerId: ids.offerId,
            tradeId: ids.tradeId,
            payload: event.payload,
          })
          .onConflictDoNothing({ target: [events.txHash, events.eventIndex] })
          .returning({ txHash: events.txHash })
        if (inserted.length > 0) result.newEvents += 1

        if (event.kind === 'price_set' && event.payload.price && event.payload.timestamp) {
          const assetValue = event.payload.asset
          const asset =
            typeof assetValue === 'string'
              ? assetValue
              : assetValue && typeof assetValue === 'object' && 'Other' in assetValue
                ? String((assetValue as { Other: unknown }).Other)
                : feedSymbol
          await tx
            .insert(navPrices)
            .values({
              asset,
              price: String(event.payload.price),
              navDecimals: manifest.feeds.demo.decimals,
              ts: BigInt(String(event.payload.timestamp)),
              source: String(event.payload.source ?? 'demo'),
              txHash: event.txHash,
              ledger: event.ledger,
            })
            .onConflictDoUpdate({
              // The oracle can publish several prices with the same timestamp;
              // the newest event (highest ledger) wins so history matches lastprice().
              target: [navPrices.asset, navPrices.ts],
              set: {
                price: String(event.payload.price),
                navDecimals: manifest.feeds.demo.decimals,
                source: String(event.payload.source ?? 'demo'),
                txHash: event.txHash,
                ledger: event.ledger,
              },
            })
        }
      }

      for (const row of validOffers) {
        await tx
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
      for (const row of validTrades) {
        await tx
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
              lastLedger: row.lastLedger,
              updatedAt: new Date(),
            },
          })
      }

      await tx
        .insert(indexerState)
        .values({ id: 1, lastLedger: pageMax, cursor: res.cursor ?? null, lastRunAt: new Date(), lastError: null })
        .onConflictDoUpdate({
          target: indexerState.id,
          set: { lastLedger: pageMax, cursor: res.cursor ?? null, lastRunAt: new Date(), lastError: null },
        })
    })

    lastLedger = pageMax
    // RPC can return a short page with a cursor when it caps how many ledgers
    // one response scans. Keep following that cursor until a page is empty.
    cursor = res.cursor ?? null
    result.processed += rawEvents.length
    result.affectedOffers += validOffers.length
    result.affectedTrades += validTrades.length
    result.lastLedger = lastLedger
    if (cursor === null) break
  }

  // Caught up: advance the indexer cursor to the chain head so /api/health lag
  // reflects real lag instead of the last event's ledger.
  if (cursor === null) {
    try {
      const head = await withRpcRetry(() => server.getLatestLedger())
      const headLedger = Number(head.sequence ?? 0)
      if (headLedger > lastLedger) {
        lastLedger = headLedger
        result.lastLedger = headLedger
      }
    } catch {
      // Keep the last processed ledger when the head read fails.
    }
    await db
      .insert(indexerState)
      .values({ id: 1, lastLedger, cursor: null, lastRunAt: new Date(), lastError: null })
      .onConflictDoUpdate({
        target: indexerState.id,
        set: { lastLedger, cursor: null, lastRunAt: new Date(), lastError: null },
      })
  }

  return result
}

/** Reconcile: find offers/trades missing from the DB and re-read them from chain. */
export async function reconcileIndexer(): Promise<{ restoredOffers: number; restoredTrades: number }> {
  const db = getDb()
  if (!db) throw new Error('DATABASE_URL is not configured')
  const manifest = loadDeployment()
  let restoredOffers = 0
  let restoredTrades = 0

  // next_ids() gives the counters; sync any gap bounded to 50 per run.
  const { Client } = await import('@apstar/bindings-desk')
  const client = new Client({
    contractId: manifest.contracts.desk.id,
    networkPassphrase: 'Test SDF Network ; September 2015',
    rpcUrl: process.env.RPC_URL || 'https://soroban-testnet.stellar.org',
    publicKey: process.env.INDEXER_SOURCE || manifest.roles.deployer,
  })
  const idsTx = await client.next_ids()
  const nextOffer = Number(idsTx.result.next_offer_id)
  const nextTrade = Number(idsTx.result.next_trade_id)
  for (let id = Math.max(1, nextOffer - 50); id < nextOffer; id++) {
    const exists = await db.select().from(offers).where(eq(offers.offerId, BigInt(id))).limit(1)
    if (exists.length === 0) {
      const offer = await readOffer(BigInt(id))
      if (offer) {
        await db.insert(offers).values(offerRow(offer, '', 0)).onConflictDoNothing()
        restoredOffers += 1
      }
    }
  }
  for (let id = Math.max(1, nextTrade - 50); id < nextTrade; id++) {
    const exists = await db.select().from(trades).where(eq(trades.tradeId, BigInt(id))).limit(1)
    if (exists.length === 0) {
      const trade = await readTrade(BigInt(id))
      if (trade) {
        await db.insert(trades).values(tradeRow(trade, 0)).onConflictDoNothing()
        restoredTrades += 1
      }
    }
  }
  return { restoredOffers, restoredTrades }
}
