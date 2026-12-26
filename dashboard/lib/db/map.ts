import { collateralRequired } from '@apstar/shared/math'
import type { Deployment } from '@apstar/config'
import type { BoundQuote } from '@/lib/chain/reads'
import type { EventRow, NavPriceRow, OfferRow, TradeRow } from './queries'

const TRADE_STATUS = ['Open', 'MarginCalled', 'Closed', 'Defaulted'] as const

function assetMeta(manifest: Deployment, token: string) {
  if (manifest.assets.TBILL.sac === token) {
    return { token, code: manifest.assets.TBILL.code, decimals: manifest.assets.TBILL.decimals }
  }
  if (manifest.assets.TUSDC.sac === token) {
    return { token, code: manifest.assets.TUSDC.code, decimals: manifest.assets.TUSDC.decimals }
  }
  return { token, code: 'UNKNOWN', decimals: 7 }
}

export function mapOffer(
  row: OfferRow,
  manifest: Deployment,
  nav?: { price: string; decimals: number; timestamp: number; ageSecs: number; stale: boolean },
  labels: Map<string, string> = new Map(),
) {
  let example: { principal: string; collateralRequired: string } | undefined
  if (nav && BigInt(nav.price) > 0n) {
    try {
      example = {
        principal: row.principalRemaining,
        collateralRequired: collateralRequired(
          BigInt(row.principalRemaining),
          row.haircutBps,
          BigInt(nav.price),
          { cashDecimals: 7, collateralDecimals: 7, navDecimals: nav.decimals },
        ).toString(),
      }
    } catch {
      example = undefined
    }
  }
  return {
    offerId: row.offerId.toString(),
    maker: row.maker,
    ...(labels.has(row.maker) ? { makerLabel: labels.get(row.maker) } : { makerLabel: 'Demo lender' }),
    cash: assetMeta(manifest, row.cashToken),
    collateral: assetMeta(manifest, row.collateralToken),
    principalMax: row.principalMax,
    principalRemaining: row.principalRemaining,
    minFill: row.minFill,
    rateBps: row.rateBps,
    haircutBps: row.haircutBps,
    termSecs: Number(row.termSecs),
    expiryTs: Number(row.expiryTs),
    status: row.status,
    ...(nav ? { nav } : {}),
    ...(example ? { example } : {}),
  }
}

export function mapTradeRow(row: TradeRow, labels: Map<string, string> = new Map()) {
  return {
    tradeId: row.tradeId.toString(),
    offerId: row.offerId.toString(),
    lender: row.lender,
    borrower: row.borrower,
    ...(labels.size > 0
      ? {
          lenderLabel: labels.get(row.lender) ?? 'Demo lender',
          borrowerLabel: labels.get(row.borrower) ?? 'Demo borrower',
        }
      : {}),
    cashToken: row.cashToken,
    collateralToken: row.collateralToken,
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
    status: row.status,
    marginDeadlineTs: Number(row.marginDeadlineTs),
    interestPaid: row.interestPaid,
    feePaid: row.feePaid,
    holds: row.holds ?? [],
    closedTs: Number(row.closedTs),
  }
}

export function mapEventRow(row: EventRow) {
  return {
    txHash: row.txHash,
    ledger: row.ledger,
    kind: row.kind,
    ts: Number(row.ts),
    payload: row.payload,
  }
}

export function mapNavRow(row: NavPriceRow) {
  return {
    asset: row.asset,
    price: row.price,
    decimals: row.navDecimals,
    timestamp: Number(row.ts),
    ageSecs: Math.max(0, Math.floor(Date.now() / 1000) - Number(row.ts)),
    stale: false,
    source: row.source,
  }
}

export function mapBoundQuote(q: BoundQuote) {
  const status = TRADE_STATUS[Number(q.status)] ?? 'Open'
  return {
    tradeId: q.trade_id.toString(),
    status,
    principal: BigInt(q.principal).toString(),
    accruedInterest: BigInt(q.accrued_interest).toString(),
    fee: BigInt(q.fee).toString(),
    debt: BigInt(q.debt).toString(),
    collateralAmount: BigInt(q.collateral_amount).toString(),
    collateralValue: BigInt(q.collateral_value).toString(),
    ratioBps: Number(q.ratio_bps),
    requiredValue: BigInt(q.required_value).toString(),
    topUpNeeded: BigInt(q.top_up_needed).toString(),
    nav: {
      price: BigInt(q.nav).toString(),
      timestamp: Number(q.nav_ts),
      ageSecs: Number(q.nav_age_secs),
      stale: Boolean(q.nav_stale),
    },
    maturityTs: Number(q.maturity_ts),
    secondsToMaturity: Number(q.seconds_to_maturity),
    marginDeadlineTs: Number(q.margin_deadline_ts),
    navStale: Boolean(q.nav_stale),
    canClose: Boolean(q.can_close),
    canMarginCall: Boolean(q.can_margin_call),
    canTopUp: Boolean(q.can_top_up),
    canClaimDefault: Boolean(q.can_claim_default),
    canRoll: Boolean(q.can_roll),
    holds: (q.holds ?? []).map((h, index) => ({
      index,
      beneficiary: h.beneficiary,
      fallback: h.fallback,
      amount: BigInt(h.amount).toString(),
      since: Number(h.since),
      timeoutSecs: Number(h.timeout_secs),
    })),
  }
}
