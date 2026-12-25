export type OfferStatus = 'Open' | 'Cancelled' | 'Filled'
export type TradeStatus = 'Open' | 'MarginCalled' | 'Closed' | 'Defaulted'

export interface Offer {
  id: number
  maker: string
  makerLabel: string
  cashCode: string
  collateralCode: string
  principalMax: string
  remaining: string
  minFill: string
  rateBps: number
  haircutBps: number
  termSecs: number
  expiryTs: number
  postedTs: number
  status: OfferStatus
}

export interface Hold {
  index: number
  beneficiary: string
  beneficiaryLabel: string
  fallback: string
  amount: string
  since: number
  timeoutSecs: number
  reason: string
}

export interface Trade {
  id: number
  offerId: number
  lender: string
  lenderLabel: string
  borrower: string
  borrowerLabel: string
  cashCode: string
  collateralCode: string
  principal: string
  collateralAmount: string
  rateBps: number
  haircutBps: number
  maintenanceBps: number
  navOpen: string
  navDecimals: number
  openTs: number
  lastAccrualTs: number
  maturityTs: number
  status: TradeStatus
  marginDeadlineTs: number
  interestPaid: string
  feePaid: string
  holds: Hold[]
}

export interface Quote {
  tradeId: number
  status: TradeStatus
  principal: bigint
  accruedInterest: bigint
  fee: bigint
  debt: bigint
  collateralAmount: bigint
  nav: bigint
  navTs: number
  navAgeSecs: number
  navStale: boolean
  collateralValue: bigint
  ratioBps: number
  requiredValue: bigint
  topUpNeeded: bigint
  maturityTs: number
  secondsToMaturity: number
  marginDeadlineTs: number
  canClose: boolean
  canMarginCall: boolean
  canTopUp: boolean
  canClaimDefault: boolean
  canRoll: boolean
  holds: Hold[]
}

export interface NavPoint {
  ts: number
  price: string
}

export interface NavSnapshot {
  asset: string
  price: string
  decimals: number
  ts: number
  source: string
  ageSecs: number
  stale: boolean
  history: NavPoint[]
}

export interface EventItem {
  id: string
  kind: string
  label: string
  ts: number
  txHash: string | null
  detail?: string
}

export interface Stats {
  offersOpen: number
  tradesOpen: number
  principalOpen: string
  collateralOpen: string
  weightedRateBps: number
  feeBps: number
  nav: string
  navChangeBps: number
}

export interface BookResponse {
  data: Offer[]
  meta: ApiMeta
}

export interface ApiMeta {
  source: 'fixture' | 'chain'
  ledger: number
  indexedAt: number
  stale: boolean
  demo: boolean
}

export interface TradeResponse {
  data: { trade: Trade; quote: Quote; events: EventItem[] }
  meta: ApiMeta
}

export interface EvidenceItem {
  key: string
  label: string
  txHash: string | null
  status: 'verified' | 'pending' | 'missing' | 'failed'
  detail: string
}

export interface VerifyResponse {
  data: {
    contracts: { alias: string; id: string | null; wasmHash: string | null; deployTx: string | null; verified: boolean }[]
    evidence: EvidenceItem[]
    summary: { verified: number; total: number; ok: boolean }
  }
  meta: ApiMeta
}

export interface HealthResponse {
  ok: boolean
  db: 'ok' | 'degraded' | 'down'
  rpc: 'ok' | 'degraded' | 'down'
  ledger: number
  lag: number
  version: string
  source: 'fixture' | 'chain'
}
