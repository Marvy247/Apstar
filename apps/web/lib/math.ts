/**
 * Integer math mirroring docs/02-repo-mechanics.md.
 * All amounts are token base units (7 decimals); NAV is SEP-40 14 decimals.
 */

export const BPS_DENOM = 10_000n
export const NAV_SCALE = 10n ** 14n
export const TOKEN_SCALE = 10n ** 7n
export const SECONDS_PER_YEAR_ACTUAL_360 = 31_104_000n
export const DEFAULT_MIN_ACCRUAL = 86_400n

export function mulDivFloor(a: bigint, b: bigint, c: bigint): bigint {
  if (c === 0n) throw new Error('division by zero')
  return (a * b) / c
}

export function mulDivCeil(a: bigint, b: bigint, c: bigint): bigint {
  if (c === 0n) throw new Error('division by zero')
  if (a === 0n || b === 0n) return 0n
  return (a * b + c - 1n) / c
}

/** Collateral units required at open, using the current NAV. */
export function collateralRequired(principal: bigint, haircutBps: number, nav: bigint): bigint {
  return mulDivCeil(principal * (BPS_DENOM + BigInt(haircutBps)), NAV_SCALE, BPS_DENOM * nav)
}

/** Collateral value in cash units. */
export function collateralValue(collateral: bigint, nav: bigint): bigint {
  return mulDivFloor(collateral, nav * TOKEN_SCALE, NAV_SCALE * TOKEN_SCALE)
}

export function accruedInterest(principal: bigint, rateBps: number, elapsedSecs: bigint, minAccrual = DEFAULT_MIN_ACCRUAL) {
  const effective = elapsedSecs < minAccrual ? minAccrual : elapsedSecs
  return mulDivFloor(principal * BigInt(rateBps), effective, BPS_DENOM * SECONDS_PER_YEAR_ACTUAL_360)
}

export function feeOnInterest(interest: bigint, feeBps: number) {
  return mulDivFloor(interest, BigInt(feeBps), BPS_DENOM)
}

export function ratioBps(value: bigint, debt: bigint) {
  if (debt === 0n) return 0
  return Number(mulDivFloor(value, BPS_DENOM, debt))
}

export function requiredValue(debt: bigint, maintenanceBps: number) {
  return mulDivCeil(debt * (BPS_DENOM + BigInt(maintenanceBps)), BPS_DENOM, 1n)
}

/** Two-step top-up target, so a topped-up trade is never one unit short. */
export function requiredCollateral(debt: bigint, maintenanceBps: number, nav: bigint) {
  const reqValue = requiredValue(debt, maintenanceBps)
  return mulDivCeil(reqValue, NAV_SCALE, nav)
}

export function topUpNeeded(debt: bigint, maintenanceBps: number, nav: bigint, collateral: bigint) {
  const target = requiredCollateral(debt, maintenanceBps, nav)
  return target > collateral ? target - collateral : 0n
}

/** Collateral units the lender receives on default, capped by holdings at call site. */
export function defaultClaim(debt: bigint, nav: bigint) {
  return mulDivCeil(debt, NAV_SCALE, nav)
}

export const toBpsPercent = (bps: number) => `${(bps / 100).toFixed(2)}%`
