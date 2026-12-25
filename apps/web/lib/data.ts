import {
  FIXTURE_ADDRESSES,
  PROTOCOL,
  buildEvents,
  buildOffers,
  buildQuote,
  buildTrades,
  currentNav,
} from './fixtures'
import type { ApiMeta, BookResponse, HealthResponse, Offer, Stats, Trade, TradeResponse, VerifyResponse } from './types'
import { quoteToTradeRow, type TradeRow } from './view-models'

const META: ApiMeta = {
  source: 'fixture',
  ledger: 1_234_567,
  indexedAt: Math.floor(Date.now() / 1000),
  stale: false,
  demo: true,
}

export function meta(): ApiMeta {
  return { ...META, indexedAt: Math.floor(Date.now() / 1000) }
}

export function getBook(): BookResponse {
  const offers = buildOffers()
    .filter((o) => o.status === 'Open')
    .sort((a, b) => b.rateBps - a.rateBps)
  return { data: offers, meta: meta() }
}

export function getOffers(): Offer[] {
  return buildOffers()
}

export function getTrades(): Trade[] {
  return buildTrades()
}

export function getTrade(id: number): TradeResponse | null {
  const trade = buildTrades().find((t) => t.id === id)
  if (!trade) return null
  const nav = currentNav()
  return {
    data: {
      trade,
      quote: buildQuote(trade, BigInt(nav.price), nav.ts),
      events: buildEvents(trade),
    },
    meta: meta(),
  }
}

export function getTradeRows(): TradeRow[] {
  const nav = currentNav()
  return buildTrades().map((trade) => quoteToTradeRow(trade, buildQuote(trade, BigInt(nav.price), nav.ts)))
}

export function getStats(): Stats {
  const offers = buildOffers().filter((o) => o.status === 'Open')
  const trades = buildTrades()
  const open = trades.filter((t) => t.status === 'Open' || t.status === 'MarginCalled')
  const principalOpen = open.reduce((acc, t) => acc + BigInt(t.principal), 0n)
  const collateralOpen = open.reduce((acc, t) => acc + BigInt(t.collateralAmount), 0n)
  const weighted = open.length
    ? Math.round(
        open.reduce((acc, t) => acc + t.rateBps * Number(t.principal), 0) /
          Math.max(1, Number(principalOpen)),
      )
    : 0
  return {
    offersOpen: offers.length,
    tradesOpen: open.length,
    principalOpen: principalOpen.toString(),
    collateralOpen: collateralOpen.toString(),
    weightedRateBps: weighted,
    feeBps: PROTOCOL.feeBps,
    nav: currentNav().price,
    navChangeBps: -300,
  }
}

export function getNav() {
  return { data: currentNav(), meta: meta() }
}

export function getIssuer() {
  const nav = currentNav()
  return {
    data: {
      asset: 'TBILL',
      issuer: FIXTURE_ADDRESSES.issuer,
      cashIssuer: 'GDEMOCASHISSUER',
      flags: { authRequired: true, authRevocable: true, authClawbackEnabled: true, authImmutable: false },
      flagValue: 11,
      supply: '8000000000000',
      deskBalance: '2000000000000',
      nav: nav.price,
      navTs: nav.ts,
      authorized: [
        { label: 'Demo lender', address: FIXTURE_ADDRESSES.lender, type: 'Account' as const, authorized: true, balance: '1000000000000' },
        { label: 'Demo borrower', address: FIXTURE_ADDRESSES.borrower, type: 'Account' as const, authorized: true, balance: '5000000000000' },
        { label: 'Demo fee account', address: FIXTURE_ADDRESSES.fees, type: 'Account' as const, authorized: true, balance: '0' },
        { label: 'Apstar desk', address: FIXTURE_ADDRESSES.desk, type: 'Contract' as const, authorized: true, balance: '2000000000000' },
      ],
      holds: buildTrades().flatMap((t) => t.holds.map((h) => ({ ...h, tradeId: t.id }))),
    },
    meta: meta(),
  }
}

export function getVerify(): VerifyResponse {
  return {
    data: {
      contracts: [
        { alias: 'apstar_desk', id: null, wasmHash: null, deployTx: null, verified: false },
        { alias: 'apstar_oracle', id: null, wasmHash: null, deployTx: null, verified: false },
        { alias: 'TBILL SAC', id: null, wasmHash: null, deployTx: null, verified: false },
        { alias: 'TUSDC SAC', id: null, wasmHash: null, deployTx: null, verified: false },
      ],
      evidence: [],
      summary: { verified: 0, total: 0, ok: false },
    },
    meta: meta(),
  }
}

export function getHealth(): HealthResponse {
  return {
    ok: true,
    db: 'ok',
    rpc: 'ok',
    ledger: meta().ledger,
    lag: 2,
    version: '0.1.0-fixture',
    source: 'fixture',
  }
}
