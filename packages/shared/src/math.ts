/**
 * Integer math mirroring docs/02-repo-mechanics.md §5.
 * Every function works on bigint and applies the exact rounding direction
 * from doc 02 §15. Never use floating point for amounts.
 */

import { NAV_DECIMALS, TOKEN_DECIMALS } from './amount'

export const BPS_DENOM = 10_000n
export const NAV_SCALE = 10n ** 14n
export const TOKEN_SCALE = 10n ** 7n
export const SECONDS_PER_YEAR_ACTUAL_360 = 31_104_000n
export const DAY_SECS = 86_400n
export const DEFAULT_MIN_ACCRUAL = 86_400n
export const MAX_AMOUNT = 10n ** 34n

export interface DecimalConfig {
  navDecimals: number
  cashDecimals: number
  collateralDecimals: number
}

export const DEFAULT_DECIMALS: DecimalConfig = {
  navDecimals: NAV_DECIMALS,
  cashDecimals: TOKEN_DECIMALS,
  collateralDecimals: TOKEN_DECIMALS,
}

function resolveDecimals(decimals?: Partial<DecimalConfig>): DecimalConfig {
  const merged = { ...DEFAULT_DECIMALS, ...decimals }
  for (const key of ['navDecimals', 'cashDecimals', 'collateralDecimals'] as const) {
    const v = merged[key]
    if (!Number.isInteger(v) || v < 0 || v > 38) {
      throw new RangeError(`${key} must be an integer between 0 and 38, got ${v}`)
    }
  }
  return merged
}

/** floor(a * b / c), a,b >= 0, c > 0. */
export function mulDivFloor(a: bigint, b: bigint, c: bigint): bigint {
  if (c <= 0n) throw new RangeError('division by zero')
  return (a * b) / c
}

/** ceil(a * b / c), a,b >= 0, c > 0. */
export function mulDivCeil(a: bigint, b: bigint, c: bigint): bigint {
  if (c <= 0n) throw new RangeError('division by zero')
  if (a === 0n || b === 0n) return 0n
  return (a * b + c - 1n) / c
}

/**
 * Collateral units required at open (docs/02 §5.2), rounded up.
 * ceil( P * (10000 + h) * 10^nd * 10^dc / (10000 * N * 10^dk) )
 */
export function collateralRequired(
  principal: bigint,
  haircutBps: number,
  nav: bigint,
  decimals?: Partial<DecimalConfig>,
): bigint {
  if (nav <= 0n) throw new RangeError('NAV must be positive')
  if (principal < 0n) throw new RangeError('principal must be non-negative')
  const d = resolveDecimals(decimals)
  if (!Number.isInteger(haircutBps) || haircutBps < 0) throw new RangeError(`haircutBps must be a non-negative integer, got ${haircutBps}`)
  const numerator = principal * (BPS_DENOM + BigInt(haircutBps)) * 10n ** BigInt(d.navDecimals + d.collateralDecimals)
  const denominator = BPS_DENOM * nav * 10n ** BigInt(d.cashDecimals)
  return mulDivCeil(numerator, 1n, denominator)
}

/**
 * Collateral value in cash units (docs/02 §5.3), rounded down.
 * floor( collateral * N * 10^dk / (10^nd * 10^dc) )
 */
export function collateralValue(
  collateral: bigint,
  nav: bigint,
  decimals?: Partial<DecimalConfig>,
): bigint {
  if (nav <= 0n) throw new RangeError('NAV must be positive')
  if (collateral < 0n) throw new RangeError('collateral must be non-negative')
  const d = resolveDecimals(decimals)
  const numerator = collateral * nav * 10n ** BigInt(d.cashDecimals)
  const denominator = 10n ** BigInt(d.navDecimals + d.collateralDecimals)
  return mulDivFloor(numerator, 1n, denominator)
}

/**
 * Simple interest with actual/360 day count and a minimum accrual window
 * (docs/02 §5.4), rounded down.
 * floor( principal * rate_bps * max(elapsed, min_accrual) / (10000 * 31_104_000) )
 */
export function accruedInterest(
  principal: bigint,
  rateBps: number,
  elapsedSecs: bigint,
  minAccrualSecs: bigint = DEFAULT_MIN_ACCRUAL,
): bigint {
  if (principal < 0n) throw new RangeError('principal must be non-negative')
  if (elapsedSecs < 0n) throw new RangeError('elapsedSecs must be non-negative')
  if (minAccrualSecs < 0n) throw new RangeError('minAccrualSecs must be non-negative')
  if (!Number.isInteger(rateBps) || rateBps < 0) throw new RangeError(`rateBps must be a non-negative integer, got ${rateBps}`)
  const effective = elapsedSecs < minAccrualSecs ? minAccrualSecs : elapsedSecs
  const numerator = principal * BigInt(rateBps) * effective
  const denominator = BPS_DENOM * SECONDS_PER_YEAR_ACTUAL_360
  return mulDivFloor(numerator, 1n, denominator)
}

/** Alias of accruedInterest for the docs/09 naming. */
export const interest = accruedInterest

/** Desk fee on interest (docs/02 §5.4), rounded down. floor(interest * fee_bps / 10000). */
export function feeOnInterest(interestAmount: bigint, feeBps: number): bigint {
  if (interestAmount < 0n) throw new RangeError('interest must be non-negative')
  if (!Number.isInteger(feeBps) || feeBps < 0) throw new RangeError(`feeBps must be a non-negative integer, got ${feeBps}`)
  return mulDivFloor(interestAmount * BigInt(feeBps), 1n, BPS_DENOM)
}

/** Alias of feeOnInterest for the docs/09 naming. */
export const fee = feeOnInterest

/** Lender share of interest (principal + interest - fee is the debt; this is interest - fee). */
export function lenderInterest(interestAmount: bigint, feeBps: number): bigint {
  return interestAmount - feeOnInterest(interestAmount, feeBps)
}

/** Margin ratio in basis points (docs/02 §5.5), rounded down. 0 when debt is 0. */
export function ratioBps(collateralValueInCash: bigint, debt: bigint): number {
  if (debt === 0n) return 0
  return Number(mulDivFloor(collateralValueInCash * BPS_DENOM, 1n, debt))
}

/** Required collateral value for maintenance (docs/02 §5.5), rounded up. */
export function requiredValue(debt: bigint, maintenanceBps: number): bigint {
  if (debt < 0n) throw new RangeError('debt must be non-negative')
  if (!Number.isInteger(maintenanceBps) || maintenanceBps < 0) {
    throw new RangeError(`maintenanceBps must be a non-negative integer, got ${maintenanceBps}`)
  }
  return mulDivCeil(debt * (BPS_DENOM + BigInt(maintenanceBps)), 1n, BPS_DENOM)
}

export function isHealthy(collateralValueInCash: bigint, requiredValueInCash: bigint): boolean {
  return collateralValueInCash >= requiredValueInCash
}

/**
 * Required collateral units for a margin target (docs/02 §5.6, two-step ceilings).
 * ceil( ceil(debt * (10000 + m) / 10000) * 10^nd * 10^dc / (N * 10^dk) )
 */
export function requiredCollateral(
  debt: bigint,
  maintenanceBps: number,
  nav: bigint,
  decimals?: Partial<DecimalConfig>,
): bigint {
  if (nav <= 0n) throw new RangeError('NAV must be positive')
  const d = resolveDecimals(decimals)
  const reqValue = requiredValue(debt, maintenanceBps)
  const numerator = reqValue * 10n ** BigInt(d.navDecimals + d.collateralDecimals)
  const denominator = nav * 10n ** BigInt(d.cashDecimals)
  return mulDivCeil(numerator, 1n, denominator)
}

/** Extra collateral units needed to restore health (docs/02 §5.6); 0 when already healthy. */
export function topUpNeeded(
  debt: bigint,
  maintenanceBps: number,
  nav: bigint,
  collateral: bigint,
  decimals?: Partial<DecimalConfig>,
): bigint {
  const target = requiredCollateral(debt, maintenanceBps, nav, decimals)
  return target > collateral ? target - collateral : 0n
}

export interface DefaultSplit {
  /** Collateral units the lender is owed at this NAV, before capping. */
  claim: bigint
  /** Collateral units actually delivered to the lender. */
  lender: bigint
  /** Collateral units returned to the borrower. */
  borrowerExcess: bigint
  /** Unsecured shortfall in collateral units (0 when collateral covers the claim). */
  shortfall: bigint
}

/**
 * Default close-out split (docs/02 §5.7).
 * lender = min(collateral, ceil(debt * 10^nd * 10^dc / (N * 10^dk))), excess = remainder.
 */
export function defaultSplit(
  debt: bigint,
  nav: bigint,
  collateral: bigint,
  decimals?: Partial<DecimalConfig>,
): DefaultSplit {
  if (nav <= 0n) throw new RangeError('NAV must be positive')
  if (debt < 0n) throw new RangeError('debt must be non-negative')
  if (collateral < 0n) throw new RangeError('collateral must be non-negative')
  const d = resolveDecimals(decimals)
  const claim = mulDivCeil(
    debt * 10n ** BigInt(d.navDecimals + d.collateralDecimals),
    1n,
    nav * 10n ** BigInt(d.cashDecimals),
  )
  const lender = claim > collateral ? collateral : claim
  const borrowerExcess = collateral - lender
  const shortfall = claim > collateral ? claim - collateral : 0n
  return { claim, lender, borrowerExcess, shortfall }
}

/** Collateral units the lender claims on default, capped by held collateral. */
export function defaultClaim(debt: bigint, nav: bigint, decimals?: Partial<DecimalConfig>): bigint {
  return defaultSplit(debt, nav, 0n, decimals).claim
}

export const toBpsPercent = (bps: number) => `${(bps / 100).toFixed(2)}%`
