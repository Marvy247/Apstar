/**
 * Desk error codes 1–34 from docs/02-repo-mechanics.md §9.
 * Names and copy must match the spec exactly; new codes append only.
 */

export interface DeskErrorInfo {
  code: number
  name: string
  message: string
}

export const DESK_ERRORS = {
  1: { code: 1, name: 'AlreadyInitialized', message: 'Desk already initialised.' },
  2: { code: 2, name: 'NotInitialized', message: 'Desk is not initialised.' },
  3: { code: 3, name: 'Unauthorized', message: 'This wallet is not allowed to perform that action.' },
  4: { code: 4, name: 'NotFound', message: 'Not found on-chain.' },
  5: { code: 5, name: 'InvalidAmount', message: 'Amount must be greater than zero and within limits.' },
  6: { code: 6, name: 'InvalidParam', message: 'Invalid parameter.' },
  7: { code: 7, name: 'CollateralNotEligible', message: 'This collateral is not enabled on the desk.' },
  8: { code: 8, name: 'CashNotEligible', message: 'This cash asset is not enabled on the desk.' },
  9: { code: 9, name: 'HaircutTooHigh', message: 'Haircut exceeds the maximum for this collateral.' },
  10: { code: 10, name: 'OfferNotFound', message: 'Offer no longer exists.' },
  11: { code: 11, name: 'OfferClosed', message: 'Offer was cancelled or fully filled.' },
  12: { code: 12, name: 'OfferExpired', message: 'Offer expired. Refresh the book.' },
  13: { code: 13, name: 'InsufficientEscrow', message: 'Offer has less cash remaining than requested.' },
  14: { code: 14, name: 'MinFillNotMet', message: "Amount is below the offer's minimum fill." },
  15: { code: 15, name: 'StalePrice', message: 'NAV is stale. Publishing a fresh NAV is required.' },
  16: { code: 16, name: 'NoPrice', message: 'No NAV published for this collateral.' },
  17: { code: 17, name: 'PriceNotPositive', message: 'NAV must be positive.' },
  18: {
    code: 18,
    name: 'CounterpartyNotAuthorized',
    message: 'The issuer has not authorised a counterparty (or the desk) for this collateral.',
  },
  19: { code: 19, name: 'TradeNotOpen', message: 'This trade is no longer open.' },
  20: { code: 20, name: 'NotMature', message: 'The trade has not matured yet.' },
  21: { code: 21, name: 'GraceNotElapsed', message: 'The grace period after maturity has not elapsed.' },
  22: { code: 22, name: 'MarginHealthy', message: 'Collateral ratio is healthy; no margin call needed.' },
  23: { code: 23, name: 'MarginCallActive', message: 'A margin call is already active.' },
  24: { code: 24, name: 'MarginDeadlineNotPassed', message: 'The margin-call deadline has not passed.' },
  25: {
    code: 25,
    name: 'MarginUnhealthy',
    message: 'Collateral ratio is below the maintenance threshold. Top up first.',
  },
  26: {
    code: 26,
    name: 'HoldNotReady',
    message: 'The recipient is not authorised yet and the hold timeout has not elapsed.',
  },
  27: { code: 27, name: 'NoHold', message: 'There is no held delivery on this trade.' },
  28: { code: 28, name: 'MathOverflow', message: 'Amount too large.' },
  29: { code: 29, name: 'Paused', message: 'The desk is paused for new risk.' },
  30: { code: 30, name: 'SameToken', message: 'Cash and collateral cannot be the same asset.' },
  31: { code: 31, name: 'FeeTooHigh', message: 'Fee exceeds the maximum.' },
  32: { code: 32, name: 'TermOutOfBounds', message: 'Term is outside the allowed range.' },
  33: { code: 33, name: 'ExpiryInPast', message: 'Expiry must be in the future.' },
  34: { code: 34, name: 'Overflow', message: 'Arithmetic overflow.' },
} as const satisfies Record<number, DeskErrorInfo>

export type DeskErrorCode = keyof typeof DESK_ERRORS

export const DESK_ERROR_CODES = Object.keys(DESK_ERRORS).map(Number) as DeskErrorCode[]

/** Map an on-chain error code to its spec name and UI copy; unknown codes fall back. */
export function deskError(code: number): DeskErrorInfo {
  const known = (DESK_ERRORS as Record<number, DeskErrorInfo | undefined>)[code]
  if (known) return known
  return { code, name: 'Unknown', message: `Transaction failed (code ${code})` }
}

export function errorName(code: number): string {
  return deskError(code).name
}

export function errorMessage(code: number): string {
  return deskError(code).message
}

export function isKnownDeskErrorCode(code: number): code is DeskErrorCode {
  return Object.prototype.hasOwnProperty.call(DESK_ERRORS, code)
}
