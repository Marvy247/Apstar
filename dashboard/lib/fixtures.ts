import { accruedInterest, collateralValue, defaultClaim, feeOnInterest, ratioBps, requiredValue, topUpNeeded } from './math'
import type { EventItem, Hold, NavPoint, NavSnapshot, Offer, Quote, Trade } from './types'

/**
 * Fixture world used until the testnet contracts are deployed.
 * Every value is derived from docs/02 §5.9, and the UI labels it "demo data".
 * Addresses/hashes are intentionally non-chain placeholders — never invent a
 * transaction hash and present it as real.
 */

export const FIXTURE_ADDRESSES = {
  desk: 'CDESK-DEMO-NOT-DEPLOYED',
  oracle: 'CORACLE-DEMO-NOT-DEPLOYED',
  tbill: 'CTBILL-DEMO-NOT-DEPLOYED',
  tusdc: 'CTUSDC-DEMO-NOT-DEPLOYED',
  lender: 'GDEMOLENDER',
  borrower: 'GDEMOBORROWER',
  issuer: 'GDEMOISSUER',
  fees: 'GDEMOFEES',
} as const

const NAV = 970_000_000_000_00n // 0.97 with 14 decimals
const NAV_PAR = 100_000_000_000_000n

export const PROTOCOL = {
  cashDecimals: 7,
  collateralDecimals: 7,
  navDecimals: 14,
  feeBps: 1_000,
  maintenanceBps: 100,
  holdTimeoutSecs: 2_592_000,
  graceSecs: 60,
}

const now = () => Math.floor(Date.now() / 1000)

export function buildOffers(): Offer[] {
  const t = now()
  return [
    {
      id: 1,
      maker: FIXTURE_ADDRESSES.lender,
      makerLabel: 'Demo lender',
      cashCode: 'TUSDC',
      collateralCode: 'TBILL',
      principalMax: '1000000000000',
      remaining: '1000000000000',
      minFill: '1000000000',
      rateBps: 525,
      haircutBps: 200,
      termSecs: 604_800,
      expiryTs: t + 18 * 3600,
      postedTs: t - 6 * 3600,
      status: 'Open',
    },
    {
      id: 2,
      maker: FIXTURE_ADDRESSES.lender,
      makerLabel: 'Demo lender',
      cashCode: 'TUSDC',
      collateralCode: 'TBILL',
      principalMax: '250000000000',
      remaining: '250000000000',
      minFill: '0',
      rateBps: 530,
      haircutBps: 200,
      termSecs: 259_200,
      expiryTs: t + 40 * 3600,
      postedTs: t - 2 * 3600,
      status: 'Open',
    },
    {
      id: 3,
      maker: FIXTURE_ADDRESSES.lender,
      makerLabel: 'Demo lender',
      cashCode: 'TUSDC',
      collateralCode: 'TBILL',
      principalMax: '750000000000',
      remaining: '750000000000',
      minFill: '5000000000',
      rateBps: 518,
      haircutBps: 250,
      termSecs: 1_209_600,
      expiryTs: t + 60 * 3600,
      postedTs: t - 90 * 60,
      status: 'Open',
    },
    {
      id: 4,
      maker: 'GDEMOLENDER2',
      makerLabel: 'Northwind treasury',
      cashCode: 'TUSDC',
      collateralCode: 'TBILL',
      principalMax: '400000000000',
      remaining: '400000000000',
      minFill: '2000000000',
      rateBps: 540,
      haircutBps: 300,
      termSecs: 2_592_000,
      expiryTs: t + 72 * 3600,
      postedTs: t - 30 * 60,
      status: 'Open',
    },
  ]
}

function holdsForDefault(): Hold[] {
  const t = now()
  return [
    {
      index: 0,
      beneficiary: FIXTURE_ADDRESSES.lender,
      beneficiaryLabel: 'Demo lender',
      fallback: FIXTURE_ADDRESSES.lender,
      amount: '515539089347',
      since: t - 180,
      timeoutSecs: PROTOCOL.holdTimeoutSecs,
      reason: 'Issuer deauthorised the lender while the close-out was pending',
    },
    {
      index: 1,
      beneficiary: FIXTURE_ADDRESSES.borrower,
      beneficiaryLabel: 'Demo borrower',
      fallback: FIXTURE_ADDRESSES.borrower,
      amount: '15388745705',
      since: t - 180,
      timeoutSecs: PROTOCOL.holdTimeoutSecs,
      reason: 'Borrower authorisation was revoked during the delivery window',
    },
  ]
}

export function buildTrades(): Trade[] {
  const t = now()
  return [
    {
      id: 1,
      offerId: 1,
      lender: FIXTURE_ADDRESSES.lender,
      lenderLabel: 'Demo lender',
      borrower: FIXTURE_ADDRESSES.borrower,
      borrowerLabel: 'Demo borrower',
      cashCode: 'TUSDC',
      collateralCode: 'TBILL',
      principal: '1000000000000',
      collateralAmount: '1041388960482',
      rateBps: 525,
      haircutBps: 200,
      maintenanceBps: PROTOCOL.maintenanceBps,
      navOpen: NAV_PAR.toString(),
      navDecimals: PROTOCOL.navDecimals,
      openTs: t - 6 * 3600,
      lastAccrualTs: t - 6 * 3600,
      maturityTs: t + 7 * 86400 - 6 * 3600,
      status: 'Open',
      marginDeadlineTs: 0,
      interestPaid: '0',
      feePaid: '0',
      holds: [],
    },
    {
      id: 2,
      offerId: 2,
      lender: FIXTURE_ADDRESSES.lender,
      lenderLabel: 'Demo lender',
      borrower: FIXTURE_ADDRESSES.borrower,
      borrowerLabel: 'Demo borrower',
      cashCode: 'TUSDC',
      collateralCode: 'TBILL',
      principal: '500000000000',
      collateralAmount: '530927835052',
      rateBps: 600,
      haircutBps: 300,
      maintenanceBps: PROTOCOL.maintenanceBps,
      navOpen: NAV.toString(),
      navDecimals: PROTOCOL.navDecimals,
      openTs: t - 600,
      lastAccrualTs: t - 600,
      maturityTs: t - 540,
      status: 'Defaulted',
      marginDeadlineTs: 0,
      interestPaid: '0',
      feePaid: '0',
      holds: holdsForDefault(),
    },
    {
      id: 3,
      offerId: 3,
      lender: FIXTURE_ADDRESSES.lender,
      lenderLabel: 'Demo lender',
      borrower: FIXTURE_ADDRESSES.borrower,
      borrowerLabel: 'Demo borrower',
      cashCode: 'TUSDC',
      collateralCode: 'TBILL',
      principal: '250000000000',
      collateralAmount: '255000000000',
      rateBps: 510,
      haircutBps: 200,
      maintenanceBps: PROTOCOL.maintenanceBps,
      navOpen: NAV_PAR.toString(),
      navDecimals: PROTOCOL.navDecimals,
      openTs: t - 2 * 86400,
      lastAccrualTs: t - 2 * 86400,
      maturityTs: t - 86400,
      status: 'Closed',
      marginDeadlineTs: 0,
      interestPaid: '35416666',
      feePaid: '3541666',
      holds: [],
    },
  ]
}

export function currentNav(): NavSnapshot {
  const t = now()
  return {
    asset: 'TBILL',
    price: NAV.toString(),
    decimals: PROTOCOL.navDecimals,
    ts: t - 12,
    source: 'apstar_oracle (demo issuer)',
    ageSecs: 12,
    stale: false,
    history: buildNavHistory(),
  }
}

export function buildNavHistory(): NavPoint[] {
  const t = now()
  const points: NavPoint[] = []
  for (let i = 47; i >= 0; i--) {
    const age = i * 1800
    let price = 100_000_000_000_000n
    if (i <= 5) price = 970_000_000_000_00n
    else if (i <= 9) price = 985_000_000_000_00n
    else if (i <= 14) price = 995_000_000_000_00n
    const wobble = BigInt(Math.round(Math.sin(i * 1.7) * 12_000_000_000)) // ±0.0012
    points.push({ ts: t - age, price: (price + wobble).toString() })
  }
  return points
}

export function buildQuote(trade: Trade, navPrice = NAV, navTs = now() - 12): Quote {
  const t = now()
  const elapsed = BigInt(Math.max(0, t - trade.lastAccrualTs))
  const interest = accruedInterest(BigInt(trade.principal), trade.rateBps, elapsed)
  const fee = feeOnInterest(interest, PROTOCOL.feeBps)
  const debt = BigInt(trade.principal) + interest
  const collateral = BigInt(trade.collateralAmount)
  const value = collateralValue(collateral, navPrice)
  const ratio = ratioBps(value, debt)
  const reqValue = requiredValue(debt, trade.maintenanceBps)
  const topUp = topUpNeeded(debt, trade.maintenanceBps, navPrice, collateral)
  const secondsToMaturity = Math.max(0, trade.maturityTs - t)
  const navAgeSecs = Math.max(0, t - navTs)
  const navStale = navAgeSecs > 129_600
  const isOpen = trade.status === 'Open' || trade.status === 'MarginCalled'
  return {
    tradeId: trade.id,
    status: trade.status,
    principal: BigInt(trade.principal),
    accruedInterest: interest,
    fee,
    debt,
    collateralAmount: collateral,
    nav: navPrice,
    navTs,
    navAgeSecs,
    navStale,
    collateralValue: value,
    ratioBps: ratio,
    requiredValue: reqValue,
    topUpNeeded: topUp,
    maturityTs: trade.maturityTs,
    secondsToMaturity,
    marginDeadlineTs: trade.marginDeadlineTs,
    canClose: isOpen,
    canMarginCall: isOpen && ratio < Number((10_000n + BigInt(trade.maintenanceBps))) && trade.status !== 'MarginCalled',
    canTopUp: isOpen && ratio < 10_100,
    canClaimDefault:
      (trade.status === 'Open' && t >= trade.maturityTs + PROTOCOL.graceSecs) ||
      (trade.status === 'MarginCalled' && trade.marginDeadlineTs > 0 && t >= trade.marginDeadlineTs),
    canRoll: isOpen,
    holds: trade.holds,
  }
}

export function buildEvents(trade: Trade): EventItem[] {
  const base: EventItem[] = [
    {
      id: `${trade.id}-opened`,
      kind: 'trade_opened',
      label: 'Repo opened atomically',
      ts: trade.openTs,
      txHash: null,
      detail: 'Collateral in, cash out, one invocation',
    },
  ]
  if (trade.id === 1) {
    base.push(
      {
        id: 'nav-1',
        kind: 'price_set',
        label: 'NAV published at 0.9700',
        ts: now() - 1200,
        txHash: null,
        detail: 'Issuer published a new NAV; the desk reads it with a staleness guard',
      },
      {
        id: 'margin-1',
        kind: 'margin_called',
        label: 'Margin call opened',
        ts: now() - 900,
        txHash: null,
        detail: 'Ratio 9,892 bps below the 10,100 bps requirement',
      },
      {
        id: 'topup-1',
        kind: 'collateral_topped',
        label: 'Collateral topped up',
        ts: now() - 600,
        txHash: null,
        detail: '2,138.8960482 TBILL restored the position to 101.00%',
      },
    )
  }
  if (trade.id === 2) {
    base.push(
      {
        id: 'default-1',
        kind: 'trade_defaulted',
        label: 'Lender closed out at NAV',
        ts: trade.maturityTs + 120,
        txHash: null,
        detail: '51,553.9089347 TBILL to the lender, 1,538.8745705 to the borrower',
      },
      {
        id: 'hold-1',
        kind: 'hold_created',
        label: 'Two compliance holds created',
        ts: trade.maturityTs + 120,
        txHash: null,
        detail: 'Both recipients were deauthorised by the issuer; assets held, not trapped',
      },
    )
  }
  if (trade.id === 3) {
    base.push({
      id: 'closed-3',
      kind: 'trade_closed',
      label: 'Repurchased at maturity',
      ts: trade.maturityTs,
      txHash: null,
      detail: 'Principal + 35.4166666 interest; collateral returned',
    })
  }
  return base.sort((a, b) => a.ts - b.ts)
}

export function buildDefaultSplit(trade: Trade) {
  const claim = defaultClaim(BigInt(trade.principal) + 72_916_666n, NAV)
  const collateral = BigInt(trade.collateralAmount)
  const lender = claim > collateral ? collateral : claim
  return { claim, lender, excess: collateral > claim ? collateral - claim : 0n, shortfall: claim > collateral ? claim - collateral : 0n }
}
