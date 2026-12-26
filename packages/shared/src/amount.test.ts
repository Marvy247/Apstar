import { describe, expect, it } from 'vitest'
import { AmountError, formatAmount, formatUnits, parseUnits } from './amount'

describe('parseUnits', () => {
  it('parses 7-decimal token amounts', () => {
    expect(parseUnits('102000', 7)).toBe(1_020_000_000_000n)
    expect(parseUnits('100000.0000000', 7)).toBe(1_000_000_000_000n)
    expect(parseUnits('1.5', 7)).toBe(15_000_000n)
    expect(parseUnits('0.0000001', 7)).toBe(1n)
    expect(parseUnits('0', 7)).toBe(0n)
  })

  it('parses 14-decimal NAV values without precision loss', () => {
    expect(parseUnits('1.0000', 14)).toBe(100_000_000_000_000n)
    expect(parseUnits('0.97', 14)).toBe(97_000_000_000_000n)
    expect(parseUnits('1.0003', 14)).toBe(100_030_000_000_000n)
  })

  it('accepts thousands separators and surrounding whitespace', () => {
    expect(parseUnits('100,000.50', 7)).toBe(1_000_005_000_000n)
    expect(parseUnits(' 1_000.0000000 ', 7)).toBe(10_000_000_000n)
  })

  it('handles very large values beyond Number.MAX_SAFE_INTEGER', () => {
    expect(parseUnits('12345678901234567890.1234567', 7)).toBe(123_456_789_012_345_678_901_234_567n)
  })

  it('rejects negative values', () => {
    expect(() => parseUnits('-1', 7)).toThrow(AmountError)
    expect(() => parseUnits('-0.5', 7)).toThrow(AmountError)
  })

  it('rejects precision overflow', () => {
    expect(() => parseUnits('0.00000001', 7)).toThrow(/Too many decimal places/)
    expect(() => parseUnits('1.000000000000001', 14)).toThrow(AmountError)
  })

  it('rejects malformed input', () => {
    expect(() => parseUnits('', 7)).toThrow(AmountError)
    expect(() => parseUnits('abc', 7)).toThrow(AmountError)
    expect(() => parseUnits('1.2.3', 7)).toThrow(AmountError)
    expect(() => parseUnits('.5', 7)).toThrow(AmountError)
    expect(() => parseUnits('1e12', 7)).toThrow(AmountError)
  })

  it('rejects invalid decimals', () => {
    expect(() => parseUnits('1', -1)).toThrow(RangeError)
    expect(() => parseUnits('1', 1.5)).toThrow(RangeError)
  })
})

describe('formatUnits', () => {
  it('formats 7-decimal token amounts', () => {
    expect(formatUnits(1_020_000_000_000n, 7)).toBe('102000.0000000')
    expect(formatUnits(145_833_333n, 7)).toBe('14.5833333')
    expect(formatUnits(14_583_333n, 7)).toBe('1.4583333')
    expect(formatUnits(0n, 7)).toBe('0.0000000')
  })

  it('formats 14-decimal NAV values', () => {
    expect(formatUnits(100_000_000_000_000n, 14)).toBe('1.00000000000000')
    expect(formatUnits(97_000_000_000_000n, 14)).toBe('0.97000000000000')
  })

  it('truncates (never rounds) when maxFrac is given and trims zeros', () => {
    expect(formatUnits(1_020_833_333n, 7, 4)).toBe('102.0833')
    expect(formatUnits(1_000_000_000_000n, 7, 2)).toBe('100000')
    expect(formatUnits(100_000_000_000_000n, 14, 4)).toBe('1')
  })

  it('supports zero decimals', () => {
    expect(formatUnits(42n, 0)).toBe('42')
  })

  it('keeps very large values exact', () => {
    expect(formatUnits(123_456_789_012_345_678_901_234_567n, 7)).toBe('12345678901234567890.1234567')
  })
})

describe('formatAmount', () => {
  it('groups thousands and appends a symbol', () => {
    expect(formatAmount(1_020_000_000_000n, 7, { symbol: 'TBILL' })).toBe('102,000.0000000 TBILL')
    expect(formatAmount(1_000_000_000_000n, 7, { symbol: 'TUSDC' })).toBe('100,000.0000000 TUSDC')
  })

  it('supports trimming and maxFrac', () => {
    expect(formatAmount(1_020_833_333n, 7, { maxFrac: 4, trim: true, symbol: 'TUSDC' })).toBe('102.0833 TUSDC')
    expect(formatAmount(1_000_000_000_000n, 7, { maxFrac: 2, trim: true })).toBe('100,000')
  })

  it('can disable grouping', () => {
    expect(formatAmount(1_020_000_000_000n, 7, { group: false, maxFrac: 4, trim: true })).toBe('102000')
  })
})
