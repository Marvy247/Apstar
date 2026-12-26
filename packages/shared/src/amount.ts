/**
 * Decimal amount parsing and formatting for token base units and NAV prices.
 * Amounts are always integers (bigint) internally; strings are decimal units.
 * See docs/02-repo-mechanics.md §3.
 */

export const TOKEN_DECIMALS = 7
export const NAV_DECIMALS = 14

export class AmountError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'AmountError'
  }
}

function assertDecimals(decimals: number): void {
  if (!Number.isInteger(decimals) || decimals < 0 || decimals > 38) {
    throw new RangeError(`decimals must be an integer between 0 and 38, got ${decimals}`)
  }
}

/**
 * Parse a human decimal string ("102000.0000000") into base units (bigint).
 * Accepts optional thousands separators (commas/underscores/spaces).
 * Rejects negative values, malformed input and precision overflow.
 */
export function parseUnits(value: string, decimals: number): bigint {
  assertDecimals(decimals)
  if (typeof value !== 'string') throw new AmountError('Amount must be a string')
  const cleaned = value.trim().replace(/[,_\s]/g, '')
  if (cleaned === '') throw new AmountError('Amount is empty')
  if (!/^\d+(\.\d+)?$/.test(cleaned)) {
    throw new AmountError(`Invalid amount: "${value}" (negative or non-decimal values are not allowed)`)
  }
  const [whole, frac = ''] = cleaned.split('.')
  if (frac.length > decimals) {
    throw new AmountError(`Too many decimal places: "${value}" has ${frac.length}, allowed ${decimals}`)
  }
  const base = 10n ** BigInt(decimals)
  const wholeUnits = BigInt(whole) * base
  const fracUnits = frac ? BigInt(frac.padEnd(decimals, '0')) : 0n
  return wholeUnits + fracUnits
}

/**
 * Format base units as a decimal string with `decimals` places.
 * When `maxFrac` is given, extra fractional digits are truncated (never rounded)
 * and trailing zeros are removed. Without `maxFrac`, all decimals are kept.
 */
export function formatUnits(value: bigint, decimals: number, maxFrac?: number): string {
  assertDecimals(decimals)
  if (typeof value !== 'bigint') throw new AmountError('Amount must be a bigint')
  if (maxFrac !== undefined && (!Number.isInteger(maxFrac) || maxFrac < 0)) {
    throw new RangeError(`maxFrac must be a non-negative integer, got ${maxFrac}`)
  }
  const negative = value < 0n
  const abs = negative ? -value : value
  const base = 10n ** BigInt(decimals)
  const whole = abs / base
  const fracFull = decimals === 0 ? '' : (abs % base).toString().padStart(decimals, '0')
  let frac = fracFull
  if (maxFrac !== undefined && maxFrac < decimals) {
    frac = fracFull.slice(0, maxFrac).replace(/0+$/, '')
  }
  const sign = negative ? '-' : ''
  return frac.length > 0 ? `${sign}${whole.toString()}.${frac}` : `${sign}${whole.toString()}`
}

export interface FormatAmountOptions {
  /** Maximum fractional digits to show; truncated, not rounded. Default: all decimals. */
  maxFrac?: number
  /** Drop trailing zeros in the fraction. Default: false. */
  trim?: boolean
  /** Group the integer part with commas (tabular display). Default: true. */
  group?: boolean
  /** Append a ticker, e.g. "TUSDC". Default: none. */
  symbol?: string
}

/**
 * Display helper: grouped thousands, fixed decimals by default, optional ticker.
 * Example: formatAmount(102_000_000_000_0n, 7, { symbol: 'TBILL' }) === "102,000.0000000 TBILL".
 */
export function formatAmount(value: bigint, decimals: number, opts: FormatAmountOptions = {}): string {
  assertDecimals(decimals)
  const negative = value < 0n
  const abs = negative ? -value : value
  const base = 10n ** BigInt(decimals)
  const whole = (abs / base).toString()
  const grouped = opts.group === false ? whole : whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  const fracFull = decimals === 0 ? '' : (abs % base).toString().padStart(decimals, '0')
  const maxFrac = opts.maxFrac ?? decimals
  let frac = maxFrac < decimals ? fracFull.slice(0, Math.max(0, maxFrac)) : fracFull
  if (opts.trim) frac = frac.replace(/0+$/, '')
  const sign = negative ? '-' : ''
  const number = frac.length > 0 ? `${sign}${grouped}.${frac}` : `${sign}${grouped}`
  return opts.symbol ? `${number} ${opts.symbol}` : number
}
