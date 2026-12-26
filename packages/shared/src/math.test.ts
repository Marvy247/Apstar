import { describe, expect, it } from 'vitest'
import {
  accruedInterest,
  collateralRequired,
  collateralValue,
  defaultSplit,
  feeOnInterest,
  lenderInterest,
  ratioBps,
  requiredCollateral,
  requiredValue,
  topUpNeeded,
} from './math'

const PRINCIPAL = 1_000_000_000_000n // 100,000 TUSDC
const NAV_PAR = 100_000_000_000_000n // 1.0000 at 14 decimals
const NAV_097 = 97_000_000_000_000n // 0.97
const DAY = 86_400n
const WEEK = 604_800n

describe('doc 02 §5.9 golden values', () => {
  it('collateral at open is 1_020_000_000_000', () => {
    expect(collateralRequired(PRINCIPAL, 200, NAV_PAR)).toBe(1_020_000_000_000n)
  })

  it('one-day interest is 145_833_333 and fee is 14_583_333', () => {
    const i = accruedInterest(PRINCIPAL, 525, DAY)
    expect(i).toBe(145_833_333n)
    expect(feeOnInterest(i, 1_000)).toBe(14_583_333n)
    expect(lenderInterest(i, 1_000)).toBe(131_250_000n)
  })

  it('seven-day interest is 1_020_833_333', () => {
    expect(accruedInterest(PRINCIPAL, 525, WEEK)).toBe(1_020_833_333n)
  })

  it('collateral value at NAV 0.97 is 989_400_000_000', () => {
    expect(collateralValue(1_020_000_000_000n, NAV_097)).toBe(989_400_000_000n)
  })

  it('ratio at NAV 0.97 is 9_892 bps', () => {
    const debt = PRINCIPAL + 145_833_333n
    const value = collateralValue(1_020_000_000_000n, NAV_097)
    expect(ratioBps(value, debt)).toBe(9_892)
  })

  it('required value is 1_010_147_291_667 and top-up is 21_388_960_482', () => {
    const debt = PRINCIPAL + 145_833_333n
    expect(requiredValue(debt, 100)).toBe(1_010_147_291_667n)
    expect(requiredCollateral(debt, 100, NAV_097)).toBe(1_041_388_960_482n)
    expect(topUpNeeded(debt, 100, NAV_097, 1_020_000_000_000n)).toBe(21_388_960_482n)
  })

  it('ratio at open is 10_200 bps and healthy', () => {
    expect(ratioBps(1_020_000_000_000n, PRINCIPAL)).toBe(10_200)
    expect(topUpNeeded(PRINCIPAL, 100, NAV_PAR, 1_020_000_000_000n)).toBe(0n)
  })

  it('default split after the top-up', () => {
    const debt = PRINCIPAL + 145_833_333n
    const split = defaultSplit(debt, NAV_097, 1_041_388_960_482n)
    expect(split.lender).toBe(1_031_078_178_694n) // 103,107.8178694 TBILL
    expect(split.borrowerExcess).toBe(10_310_781_788n) // 1,031.0781788 TBILL
    expect(split.shortfall).toBe(0n)
  })

  it('default split without top-up records the 1,107.8178694 TBILL shortfall', () => {
    const debt = PRINCIPAL + 145_833_333n
    const split = defaultSplit(debt, NAV_097, 1_020_000_000_000n)
    expect(split.lender).toBe(1_020_000_000_000n)
    expect(split.borrowerExcess).toBe(0n)
    expect(split.shortfall).toBe(11_078_178_694n)
  })

  it('step 12 default split at 6% (one minimum-accrual day)', () => {
    const debt = 500_000_000_000n + 83_333_333n
    const split = defaultSplit(debt, NAV_097, 530_927_835_052n)
    expect(split.lender).toBe(515_549_828_179n)
    expect(split.borrowerExcess).toBe(15_378_006_873n)
    expect(split.shortfall).toBe(0n)
  })
})

describe('rounding directions (doc 02 §15)', () => {
  it('collateral required rounds up at the boundary', () => {
    // ceil(1 * 10_000 * 10^14 / (10_000 * 10^14)) = 1, but at NAV 1.0003 it needs 2 units
    expect(collateralRequired(1n, 0, NAV_PAR)).toBe(1n)
    expect(collateralRequired(1n, 0, 100_030_000_000_000n)).toBe(1n)
    expect(collateralRequired(100_030_000_000_000n, 0, 100_030_000_000_000n)).toBe(100_000_000_000_000n)
    // 100,030,000,000,001 / 1.0003 = 100,000,000,000,000.9997... -> rounds up
    expect(collateralRequired(100_030_000_000_001n, 0, 100_030_000_000_000n)).toBe(100_000_000_000_001n)
    expect(collateralRequired(1_000_000_000_000n, 200, 100_030_000_000_000n)).toBe(1_019_694_091_773n)
  })

  it('collateral value rounds down', () => {
    expect(collateralValue(3n, NAV_097)).toBe(2n)
  })

  it('interest uses at least the minimum accrual window', () => {
    expect(accruedInterest(PRINCIPAL, 525, 10n)).toBe(145_833_333n)
    expect(accruedInterest(PRINCIPAL, 525, 0n, 0n)).toBe(0n)
  })

  it('ratio is 0 when debt is 0 and rounds down', () => {
    expect(ratioBps(100n, 0n)).toBe(0)
    expect(ratioBps(1n, 3n)).toBe(3_333)
  })

  it('top-up is 0 when healthy', () => {
    expect(topUpNeeded(PRINCIPAL, 100, NAV_PAR, 1_020_000_000_000n)).toBe(0n)
  })

  it('top-up target guarantees health after the desk floors the value', () => {
    const debt = PRINCIPAL + 145_833_333n
    const target = requiredCollateral(debt, 100, NAV_097)
    expect(collateralValue(target, NAV_097) >= requiredValue(debt, 100)).toBe(true)
  })

  it('lender default share is capped at collateral and never negative', () => {
    const split = defaultSplit(PRINCIPAL * 2n, NAV_097, 1_020_000_000_000n)
    expect(split.lender).toBe(1_020_000_000_000n)
    expect(split.borrowerExcess).toBe(0n)
    expect(split.shortfall > 0n).toBe(true)
  })
})
