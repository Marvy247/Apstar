/**
 * Live read model for the dashboard pages. Used when DATABASE_URL is set.
 * Returns the same UI shapes as the fixture data, built from Postgres rows and
 * live contract reads. Server-only.
 */
import { loadDeployment, getNetwork } from '@apstar/config'
import type { OfferStatus, TradeStatus } from '@/lib/types'
import type { EventItem, Hold, NavSnapshot, Offer, Quote, Stats, Trade, TradeResponse } from '@/lib/types'
import { collateralValue, ratioBps, requiredValue, topUpNeeded } from '@/lib/math'
import {
  getEventsForTrade,
  getIndexerState,
  getLatestNav,
  getNavHistory,
  getParties,
  getStats as getStatsFromDb,
  getTradeById,
  listOffers,
  listTrades,
  type EventRow,
  type NavPriceRow,
  type OfferRow,
  type TradeRow as DbTradeRow,
} from '@/lib/db/queries'
import { readNav, readQuote, readTokenAuthorized, readTokenBalance } from '@/lib/chain/reads'
import { quoteToTradeRow, type TradeRow } from '@/lib/view-models'

export const LIVE_ASSET = 'TBILL'

function nowSecs(): number {
  return Math.floor(Date.now() / 1000)
}

function labelsMap(parties: { address: string; label: string }[]): Map<string, string> {
  return new Map(parties.map((p) => [p.address, p.label]))
}

function labelFor(address: string, labels: Map<string, string>, fallback = 'Counterparty'): string {
  if (labels.has(address)) return labels.get(address)!
  return `${fallback} ${address.slice(0, 4)}…${address.slice(-4)}`
}

async function stateMeta(ledger = 0) {
  const state = await getIndexerState().catch(() => null)
  return {
    source: 'chain' as const,
    ledger: state?.lastLedger ?? ledger,
    indexedAt: state?.lastRunAt ? Math.floor(state.lastRunAt.getTime() / 1000) : nowSecs(),
    stale: false,
    demo: true,
  }
}

async function currentNavSnapshot(): Promise<NavSnapshot> {
  const manifest = loadDeployment()
  const rows = await getNavHistory(LIVE_ASSET, 100)
  let latest: NavPriceRow | null = rows[0] ?? null
  if (!latest) {
    const live = await readNav().catch(() => null)
    if (live) {
      latest = {
        id: 0n,
        asset: LIVE_ASSET,
        price: live.price.toString(),
        navDecimals: manifest.feeds.demo.decimals,
        ts: live.timestamp,
        source: 'oracle',
        txHash: '',
        ledger: 0,
        createdAt: new Date(),
      }
    }
  }
  const now = nowSecs()
  if (!latest) {
    return {
      asset: LIVE_ASSET,
      price: '0',
      decimals: manifest.feeds.demo.decimals,
      ts: 0,
      source: 'apstar_oracle',
      ageSecs: 0,
      stale: true,
      history: [],
    }
  }
  const ts = Number(latest.ts)
  const history = rows
    .slice()
    .reverse()
    .map((r) => ({ ts: Number(r.ts), price: r.price }))
  if (history.length === 0) history.push({ ts, price: latest.price })
  return {
    asset: LIVE_ASSET,
    price: latest.price,
    decimals: latest.navDecimals,
    ts,
    source: latest.source === 'demo' ? 'apstar_oracle' : latest.source,
    ageSecs: Math.max(0, now - ts),
    stale: now - ts > manifest.params.maxNavAgeSecs,
    history,
  }
}

function mapOffer(row: OfferRow, labels: Map<string, string>): Offer {
  return {
    id: Number(row.offerId),
    maker: row.maker,
    makerLabel: labelFor(row.maker, labels, 'Maker'),
    cashCode: 'TUSDC',
    collateralCode: 'TBILL',
    principalMax: row.principalMax,
    remaining: row.principalRemaining,
    minFill: row.minFill,
    rateBps: row.rateBps,
    haircutBps: row.haircutBps,
    termSecs: Number(row.termSecs),
    expiryTs: Number(row.expiryTs),
    postedTs: Number(row.postedTs),
    status: row.status as OfferStatus,
  }
}

function mapHold(hold: DbTradeRow['holds'][number], index: number, labels: Map<string, string>, reasonOverride?: string): Hold {
  return {
    index,
    beneficiary: hold.beneficiary,
    beneficiaryLabel: labelFor(hold.beneficiary, labels, 'Recipient'),
    fallback: hold.fallback,
    amount: hold.amount,
    since: hold.since,
    timeoutSecs: hold.timeoutSecs,
    reason: reasonOverride ?? 'Issuer deauthorised the recipient when delivery was attempted',
  }
}

function mapTrade(row: DbTradeRow, labels: Map<string, string>): Trade {
  return {
    id: Number(row.tradeId),
    offerId: Number(row.offerId),
    lender: row.lender,
    lenderLabel: labelFor(row.lender, labels, 'Lender'),
    borrower: row.borrower,
    borrowerLabel: labelFor(row.borrower, labels, 'Borrower'),
    cashCode: 'TUSDC',
    collateralCode: 'TBILL',
    principal: row.principal,
    collateralAmount: row.collateralAmount,
    rateBps: row.rateBps,
    haircutBps: row.haircutBps,
    maintenanceBps: row.maintenanceBps,
    navOpen: row.navOpen,
    navDecimals: row.navDecimals,
    openTs: Number(row.openTs),
    lastAccrualTs: Number(row.lastAccrualTs),
    maturityTs: Number(row.maturityTs),
    status: row.status as TradeStatus,
    marginDeadlineTs: Number(row.marginDeadlineTs),
    interestPaid: row.interestPaid,
    feePaid: row.feePaid,
    holds: (row.holds ?? []).map((h, i) => mapHold(h, i, labels)),
  }
}

function fallbackQuote(trade: Trade, nav: NavSnapshot): Quote {
  const now = nowSecs()
  const principal = BigInt(trade.principal)
  const collateralAmount = BigInt(trade.collateralAmount)
  const navPrice = BigInt(nav.price || trade.navOpen)
  const value = navPrice > 0n ? collateralValue(collateralAmount, navPrice) : 0n
  const required = requiredValue(principal, trade.maintenanceBps)
  return {
    tradeId: trade.id,
    status: trade.status,
    principal,
    accruedInterest: 0n,
    fee: 0n,
    debt: principal,
    collateralAmount,
    nav: navPrice,
    navTs: nav.ts,
    navAgeSecs: nav.ageSecs,
    navStale: nav.stale,
    collateralValue: value,
    ratioBps: value > 0n ? ratioBps(value, principal) : 0,
    requiredValue: required,
    topUpNeeded: topUpNeeded(principal, trade.maintenanceBps, navPrice, collateralAmount),
    maturityTs: trade.maturityTs,
    secondsToMaturity: Math.max(0, trade.maturityTs - now),
    marginDeadlineTs: trade.marginDeadlineTs,
    canClose: false,
    canMarginCall: false,
    canTopUp: false,
    canClaimDefault: false,
    canRoll: false,
    holds: trade.holds,
  }
}

function eventLabel(row: EventRow): { label: string; detail: string } {
  const p = (row.payload ?? {}) as Record<string, unknown>
  switch (row.kind) {
    case 'trade_opened':
      return {
        label: 'Repo opened atomically',
        detail: `Principal ${String(p.principal ?? '')} TUSDC · collateral ${String(p.collateral_amount ?? '')} TBILL`,
      }
    case 'trade_closed':
      return { label: 'Repurchased at maturity', detail: 'Principal, interest and collateral settled' }
    case 'margin_called':
      return { label: 'Margin call opened', detail: 'Collateral ratio fell below the maintenance threshold' }
    case 'collateral_topped':
      return { label: 'Collateral topped up', detail: `Added ${String(p.amount ?? '')} TBILL` }
    case 'trade_defaulted':
      return { label: 'Lender closed out at NAV', detail: 'Collateral converted at NAV; excess returned' }
    case 'hold_created':
      return { label: 'Compliance hold created', detail: 'Recipient was not authorised when delivery was attempted' }
    case 'hold_released':
      return { label: 'Compliance hold released', detail: 'Recipient authorised; held delivery completed' }
    case 'price_set':
      return { label: 'NAV published', detail: `Price ${String(p.price ?? '')}` }
    case 'offer_posted':
      return { label: 'Offer posted', detail: `Offer #${String(p.offer_id ?? '')}` }
    case 'offer_cancelled':
      return { label: 'Offer cancelled', detail: `Offer #${String(p.offer_id ?? '')}` }
    default:
      return { label: row.kind.replace(/_/g, ' '), detail: row.txHash.slice(0, 12) + '…' }
  }
}

function mapEvent(row: EventRow, i: number): EventItem {
  const { label, detail } = eventLabel(row)
  return {
    id: `${row.txHash}:${i}`,
    kind: row.kind,
    label,
    ts: Number(row.ts),
    txHash: row.txHash || null,
    detail,
  }
}

// ---- public API used by pages ----

export async function liveGetBook() {
  const [rows, parties, nav] = await Promise.all([listOffers({ limit: 100 }), getParties(), currentNavSnapshot()])
  const labels = labelsMap(parties)
  const offers = rows
    .filter((row) => BigInt(row.expiryTs) > BigInt(nowSecs()))
    .map((row) => mapOffer(row, labels))
  const meta = await stateMeta()
  return { data: offers, meta }
}

export async function liveGetOffers(): Promise<Offer[]> {
  const [rows, parties] = await Promise.all([listOffers({ limit: 100 }), getParties()])
  const labels = labelsMap(parties)
  return rows.map((row) => mapOffer(row, labels))
}

export async function liveGetTrades(): Promise<Trade[]> {
  const [rows, parties] = await Promise.all([listTrades({ limit: 100 }), getParties()])
  const labels = labelsMap(parties)
  return rows.map((row) => mapTrade(row, labels))
}

async function liveQuoteFor(trade: Trade): Promise<{ quote: Quote; rpcError: boolean }> {
  const [bound, nav] = await Promise.all([readQuote(BigInt(trade.id)).catch(() => null), currentNavSnapshot()])
  if (!bound) return { quote: fallbackQuote(trade, nav), rpcError: true }
  const holds: Hold[] = (bound.holds ?? []).map((h, index) =>
    mapHold(
      {
        index,
        beneficiary: h.beneficiary,
        fallback: h.fallback,
        amount: BigInt(h.amount).toString(),
        since: Number(h.since),
        timeoutSecs: Number(h.timeout_secs),
      },
      index,
      new Map([[h.beneficiary, trade.lenderLabel]]),
    ),
  )
  const quote: Quote = {
    tradeId: trade.id,
    status: trade.status,
    principal: BigInt(bound.principal),
    accruedInterest: BigInt(bound.accrued_interest),
    fee: BigInt(bound.fee),
    debt: BigInt(bound.debt),
    collateralAmount: BigInt(bound.collateral_amount),
    nav: BigInt(bound.nav),
    navTs: Number(bound.nav_ts),
    navAgeSecs: Number(bound.nav_age_secs),
    navStale: Boolean(bound.nav_stale),
    collateralValue: BigInt(bound.collateral_value),
    ratioBps: Number(bound.ratio_bps),
    requiredValue: BigInt(bound.required_value),
    topUpNeeded: BigInt(bound.top_up_needed),
    maturityTs: Number(bound.maturity_ts),
    secondsToMaturity: Number(bound.seconds_to_maturity),
    marginDeadlineTs: Number(bound.margin_deadline_ts),
    canClose: Boolean(bound.can_close),
    canMarginCall: Boolean(bound.can_margin_call),
    canTopUp: Boolean(bound.can_top_up),
    canClaimDefault: Boolean(bound.can_claim_default),
    canRoll: Boolean(bound.can_roll),
    holds,
  }
  return { quote, rpcError: false }
}

export async function liveGetTrade(id: number): Promise<TradeResponse | null> {
  if (!Number.isInteger(id) || id <= 0) return null
  const row = await getTradeById(BigInt(id))
  if (!row) return null
  const [parties, events] = await Promise.all([getParties(), getEventsForTrade(BigInt(id))])
  const labels = labelsMap(parties)
  const trade = mapTrade(row, labels)
  const { quote, rpcError } = await liveQuoteFor(trade)
  const state = await getIndexerState().catch(() => null)
  return {
    data: { trade, quote, events: events.map(mapEvent) },
    meta: {
      source: 'chain',
      ledger: state?.lastLedger ?? row.lastLedger,
      indexedAt: state?.lastRunAt ? Math.floor(state.lastRunAt.getTime() / 1000) : nowSecs(),
      stale: false,
      demo: true,
      ...(rpcError ? { rpcError: true } : {}),
    } as TradeResponse['meta'] & { rpcError?: boolean },
  }
}

export async function liveGetTradeRows(): Promise<TradeRow[]> {
  const trades = await liveGetTrades()
  const out: TradeRow[] = []
  for (const trade of trades) {
    const { quote } = await liveQuoteFor(trade)
    out.push(quoteToTradeRow(trade, quote))
  }
  return out
}

export async function liveGetStats(): Promise<Stats> {
  const manifest = loadDeployment()
  const [stats, nav] = await Promise.all([getStatsFromDb(), currentNavSnapshot()])
  return {
    offersOpen: Number(stats?.offersOpen ?? 0),
    tradesOpen: Number(stats?.tradesOpen ?? 0),
    principalOpen: String(stats?.principalOpen ?? '0'),
    collateralOpen: String(stats?.collateralOpen ?? '0'),
    weightedRateBps: Number(stats?.avgRateBps ?? 0),
    feeBps: manifest.params.feeBps,
    nav: nav.price,
    navChangeBps: 0,
  }
}

export async function liveGetNav() {
  const nav = await currentNavSnapshot()
  return { data: nav, meta: await stateMeta() }
}

// Stellar account flag bits: AUTH_REQUIRED 1, AUTH_REVOCABLE 2, AUTH_IMMUTABLE 4, AUTH_CLAWBACK_ENABLED 8.
function flagsFromValue(flagValue: number) {
  return {
    authRequired: (flagValue & 1) !== 0,
    authRevocable: (flagValue & 2) !== 0,
    authImmutable: (flagValue & 4) !== 0,
    authClawbackEnabled: (flagValue & 8) !== 0,
  }
}

function flagsToValue(flags: NonNullable<HorizonAssetRecord['flags']>): number {
  return (
    (flags.auth_required ? 1 : 0) |
    (flags.auth_revocable ? 2 : 0) |
    (flags.auth_immutable ? 4 : 0) |
    (flags.auth_clawback_enabled ? 8 : 0)
  )
}

interface HorizonAssetRecord {
  /** Older Horizon versions exposed a single total; newer ones split it by holder type. */
  amount?: string
  balances?: { authorized?: string; authorized_to_maintain_liabilities?: string; unauthorized?: string }
  contracts_amount?: string
  claimable_balances_amount?: string
  liquidity_pools_amount?: string
  flags?: { auth_required?: boolean; auth_revocable?: boolean; auth_immutable?: boolean; auth_clawback_enabled?: boolean }
}

function amountUnits(amount: string | undefined): bigint {
  if (!amount) return 0n
  const [whole = '0', frac = ''] = amount.split('.')
  return BigInt(whole || '0') * 10_000_000n + BigInt((frac + '0000000').slice(0, 7))
}

/** Total supply in 7-decimal units: account balances plus contract, claimable-balance and LP holdings. */
function supplyFromAsset(record: HorizonAssetRecord): string {
  if (typeof record.amount === 'string') return amountUnits(record.amount).toString()
  const total =
    amountUnits(record.balances?.authorized) +
    amountUnits(record.balances?.authorized_to_maintain_liabilities) +
    amountUnits(record.balances?.unauthorized) +
    amountUnits(record.contracts_amount) +
    amountUnits(record.claimable_balances_amount) +
    amountUnits(record.liquidity_pools_amount)
  return total.toString()
}

async function fetchTbillAsset(issuer: string, fallbackFlags: number): Promise<{ supply: string; flagValue: number }> {
  const network = getNetwork('testnet')
  const url = `${network.horizonUrl}/assets?asset_code=TBILL&asset_issuer=${issuer}`
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(url, { headers: { accept: 'application/json' } })
      if (!res.ok) throw new Error(`Horizon ${res.status}`)
      const json = (await res.json()) as { _embedded?: { records?: HorizonAssetRecord[] } }
      const record = json._embedded?.records?.[0]
      if (!record) return { supply: '0', flagValue: fallbackFlags }
      return {
        supply: supplyFromAsset(record),
        flagValue: record.flags ? flagsToValue(record.flags) : fallbackFlags,
      }
    } catch {
      if (attempt < 2) await new Promise((r) => setTimeout(r, 400 * (attempt + 1)))
    }
  }
  return { supply: '0', flagValue: fallbackFlags }
}

export async function liveGetIssuer() {
  const manifest = loadDeployment()
  const [parties, nav, tradeRows, state, asset] = await Promise.all([
    getParties(),
    currentNavSnapshot(),
    listTrades({ limit: 100 }),
    getIndexerState().catch(() => null),
    fetchTbillAsset(manifest.assets.TBILL.issuer, manifest.assets.TBILL.flags),
  ])
  const labels = labelsMap(parties)
  const partyByRole = new Map(parties.map((p) => [p.role, p]))
  const entries: Array<{ label: string; address: string; type: 'Account' | 'Contract' }> = []
  for (const role of ['lender', 'borrower', 'fee_recipient', 'deployer']) {
    const party = partyByRole.get(role)
    if (party) entries.push({ label: party.label, address: party.address, type: 'Account' })
  }
  entries.push({ label: 'Apstar desk', address: manifest.contracts.desk.id, type: 'Contract' })

  const authorized = await Promise.all(
    entries.map(async (entry) => {
      const [isAuthorized, balance] = await Promise.all([
        readTokenAuthorized(manifest.assets.TBILL.sac, entry.address).catch(() => false),
        readTokenBalance(manifest.assets.TBILL.sac, entry.address).catch(() => 0n),
      ])
      return { ...entry, authorized: isAuthorized, balance: balance.toString() }
    }),
  )

  const holds = tradeRows.flatMap((row) =>
    (row.holds ?? []).map((h) => ({
      index: h.index ?? 0,
      amount: h.amount,
      beneficiaryLabel: labelFor(h.beneficiary, labels, 'Recipient'),
      tradeId: Number(row.tradeId),
      reason: 'Delivery held: issuer authorization missing',
    })),
  )
  const deskBalance = authorized.find((a) => a.type === 'Contract')?.balance ?? '0'
  const { supply, flagValue } = asset

  return {
    data: {
      asset: 'TBILL',
      issuer: manifest.assets.TBILL.issuer,
      cashIssuer: manifest.assets.TUSDC.issuer,
      flags: flagsFromValue(flagValue),
      flagValue,
      supply,
      deskBalance,
      nav: nav.price,
      navTs: nav.ts,
      authorized,
      holds,
    },
    meta: {
      source: 'chain',
      ledger: state?.lastLedger ?? 0,
      indexedAt: state?.lastRunAt ? Math.floor(state.lastRunAt.getTime() / 1000) : nowSecs(),
      stale: false,
      demo: true,
    },
  }
}
