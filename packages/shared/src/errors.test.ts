import { describe, expect, it } from 'vitest'
import { DESK_ERRORS, DESK_ERROR_CODES, deskError, errorMessage, errorName, isKnownDeskErrorCode } from './errors'

const EXPECTED = {
  1: ['AlreadyInitialized', 'Desk already initialised.'],
  2: ['NotInitialized', 'Desk is not initialised.'],
  3: ['Unauthorized', 'This wallet is not allowed to perform that action.'],
  4: ['NotFound', 'Not found on-chain.'],
  5: ['InvalidAmount', 'Amount must be greater than zero and within limits.'],
  6: ['InvalidParam', 'Invalid parameter.'],
  7: ['CollateralNotEligible', 'This collateral is not enabled on the desk.'],
  8: ['CashNotEligible', 'This cash asset is not enabled on the desk.'],
  9: ['HaircutTooHigh', 'Haircut exceeds the maximum for this collateral.'],
  10: ['OfferNotFound', 'Offer no longer exists.'],
  11: ['OfferClosed', 'Offer was cancelled or fully filled.'],
  12: ['OfferExpired', 'Offer expired. Refresh the book.'],
  13: ['InsufficientEscrow', 'Offer has less cash remaining than requested.'],
  14: ['MinFillNotMet', "Amount is below the offer's minimum fill."],
  15: ['StalePrice', 'NAV is stale. Publishing a fresh NAV is required.'],
  16: ['NoPrice', 'No NAV published for this collateral.'],
  17: ['PriceNotPositive', 'NAV must be positive.'],
  18: ['CounterpartyNotAuthorized', 'The issuer has not authorised a counterparty (or the desk) for this collateral.'],
  19: ['TradeNotOpen', 'This trade is no longer open.'],
  20: ['NotMature', 'The trade has not matured yet.'],
  21: ['GraceNotElapsed', 'The grace period after maturity has not elapsed.'],
  22: ['MarginHealthy', 'Collateral ratio is healthy; no margin call needed.'],
  23: ['MarginCallActive', 'A margin call is already active.'],
  24: ['MarginDeadlineNotPassed', 'The margin-call deadline has not passed.'],
  25: ['MarginUnhealthy', 'Collateral ratio is below the maintenance threshold. Top up first.'],
  26: ['HoldNotReady', 'The recipient is not authorised yet and the hold timeout has not elapsed.'],
  27: ['NoHold', 'There is no held delivery on this trade.'],
  28: ['MathOverflow', 'Amount too large.'],
  29: ['Paused', 'The desk is paused for new risk.'],
  30: ['SameToken', 'Cash and collateral cannot be the same asset.'],
  31: ['FeeTooHigh', 'Fee exceeds the maximum.'],
  32: ['TermOutOfBounds', 'Term is outside the allowed range.'],
  33: ['ExpiryInPast', 'Expiry must be in the future.'],
  34: ['Overflow', 'Arithmetic overflow.'],
} as const

describe('desk error map', () => {
  it('covers every code 1–34', () => {
    expect(DESK_ERROR_CODES).toEqual(Array.from({ length: 34 }, (_, i) => i + 1))
  })

  it('maps every code to the exact spec name and copy', () => {
    for (let code = 1; code <= 34; code++) {
      const [name, message] = EXPECTED[code as keyof typeof EXPECTED]
      expect(deskError(code)).toEqual({ code, name, message })
      expect(errorName(code)).toBe(name)
      expect(errorMessage(code)).toBe(message)
      expect(isKnownDeskErrorCode(code)).toBe(true)
      expect(DESK_ERRORS[code as keyof typeof DESK_ERRORS].name).toBe(name)
    }
  })

  it('falls back for unknown codes', () => {
    expect(deskError(99)).toEqual({ code: 99, name: 'Unknown', message: 'Transaction failed (code 99)' })
    expect(errorMessage(0)).toBe('Transaction failed (code 0)')
    expect(isKnownDeskErrorCode(99)).toBe(false)
    expect(isKnownDeskErrorCode(35)).toBe(false)
  })
})
