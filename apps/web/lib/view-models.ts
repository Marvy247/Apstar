import type { Quote, Trade } from './types'

export interface TradeRow {
  id: number
  status: Trade['status']
  pair: string
  lenderLabel: string
  borrowerLabel: string
  principal: string
  collateral: string
  rateBps: number
  maturityTs: number
  debt: string
  accrued: string
  ratioBps: number
  holds: number
  nextAction: string
  nextActionTone: 'primary' | 'warning' | 'danger' | 'neutral'
  canClaim: boolean
  topUp: string
}

export function quoteToTradeRow(trade: Trade, quote: Quote): TradeRow {
  let nextAction = 'View'
  let tone: TradeRow['nextActionTone'] = 'neutral'
  if (trade.holds.length > 0) {
    nextAction = 'Release holds'
    tone = 'warning'
  } else if (quote.canClaimDefault) {
    nextAction = 'Claim default'
    tone = 'danger'
  } else if (trade.status === 'Open' && quote.ratioBps < 10_100) {
    nextAction = 'Top up'
    tone = 'warning'
  } else if (trade.status === 'MarginCalled') {
    nextAction = 'Top up before deadline'
    tone = 'warning'
  } else if (trade.status === 'Open') {
    nextAction = quote.canClose ? 'Close or roll' : 'View'
    tone = 'primary'
  } else if (trade.status === 'Defaulted') {
    nextAction = trade.holds.length ? 'Release holds' : 'Closed out'
    tone = 'danger'
  }
  return {
    id: trade.id,
    status: trade.status,
    pair: `${trade.collateralCode}/${trade.cashCode}`,
    lenderLabel: trade.lenderLabel,
    borrowerLabel: trade.borrowerLabel,
    principal: trade.principal,
    collateral: trade.collateralAmount,
    rateBps: trade.rateBps,
    maturityTs: trade.maturityTs,
    debt: quote.debt.toString(),
    accrued: quote.accruedInterest.toString(),
    ratioBps: quote.ratioBps,
    holds: trade.holds.length,
    nextAction,
    nextActionTone: tone,
    canClaim: quote.canClaimDefault,
    topUp: quote.topUpNeeded.toString(),
  }
}

