import type { Quote } from './types'

/** JSON-safe quote: all amounts become decimal strings. */
export function serializeQuote(quote: Quote) {
  return {
    ...quote,
    principal: quote.principal.toString(),
    accruedInterest: quote.accruedInterest.toString(),
    fee: quote.fee.toString(),
    debt: quote.debt.toString(),
    collateralAmount: quote.collateralAmount.toString(),
    nav: quote.nav.toString(),
    collateralValue: quote.collateralValue.toString(),
    requiredValue: quote.requiredValue.toString(),
    topUpNeeded: quote.topUpNeeded.toString(),
  }
}
