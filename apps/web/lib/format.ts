const TOKEN_DECIMALS = 7
const NAV_DECIMALS = 14

export function toBigInt(value: string | bigint | number): bigint {
  if (typeof value === 'bigint') return value
  if (typeof value === 'number') return BigInt(Math.trunc(value))
  return BigInt(value)
}

/** Human amount with fixed token decimals, grouped thousands, mono-friendly. */
export function formatUnits(value: bigint | string, decimals = TOKEN_DECIMALS, opts?: { trim?: boolean; maxFrac?: number }) {
  const v = toBigInt(value)
  const negative = v < 0n
  const abs = negative ? -v : v
  const base = 10n ** BigInt(decimals)
  const whole = abs / base
  const frac = abs % base
  let fracStr = frac.toString().padStart(decimals, '0')
  const maxFrac = opts?.maxFrac ?? decimals
  if (maxFrac < decimals) fracStr = fracStr.slice(0, maxFrac)
  if (opts?.trim) fracStr = fracStr.replace(/0+$/, '')
  const wholeStr = whole.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  return `${negative ? '-' : ''}${wholeStr}${fracStr ? `.${fracStr}` : ''}`
}

export function formatToken(value: bigint | string, symbol?: string, opts?: { maxFrac?: number; trim?: boolean }) {
  const n = formatUnits(value, TOKEN_DECIMALS, opts)
  return symbol ? `${n} ${symbol}` : n
}

export function formatNav(value: bigint | string, decimals = NAV_DECIMALS) {
  return formatUnits(value, decimals, { maxFrac: 4 })
}

export function formatBps(bps: number, digits = 2) {
  return `${(bps / 100).toFixed(digits)}%`
}

export function formatCompact(value: bigint | string, decimals = TOKEN_DECIMALS) {
  const v = toBigInt(value)
  const abs = v < 0n ? -v : v
  const base = 10n ** BigInt(decimals)
  if (abs >= 1_000_000n * base) return `${formatUnits(v, decimals, { maxFrac: 1, trim: true }).replace(/,/g, '')}M`
  if (abs >= 1_000n * base) return `${formatUnits(v, decimals, { maxFrac: 1, trim: true }).replace(/,/g, '')}k`
  return formatUnits(v, decimals, { maxFrac: 0 })
}

export function formatAddress(address: string | null, size = 4) {
  if (!address) return '—'
  if (address.length <= size * 2 + 3) return address
  return `${address.slice(0, size)}…${address.slice(-size)}`
}

export function formatDuration(seconds: number) {
  const s = Math.max(0, Math.floor(seconds))
  if (s < 60) return `${s}s`
  const m = Math.floor(s / 60)
  if (m < 60) return `${m}m ${s % 60}s`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h}h ${m % 60}m`
  const d = Math.floor(h / 24)
  return `${d}d ${h % 24}h`
}

export function formatTimestamp(ts: number, opts?: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'UTC',
    ...opts,
  }).format(new Date(ts * 1000))
}

export function relativeTime(ts: number, now = Date.now() / 1000) {
  const diff = Math.floor(now - ts)
  if (diff < 60) return `${diff}s ago`
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`
  return `${Math.floor(diff / 86400)}d ago`
}

export function formatDateShort(ts: number) {
  return new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', timeZone: 'UTC' }).format(
    new Date(ts * 1000),
  )
}
