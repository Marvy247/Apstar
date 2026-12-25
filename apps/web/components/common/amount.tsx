import { formatToken, formatUnits } from '@/lib/format'
import { cn } from '@/lib/utils'

export function Amount({
  value,
  symbol,
  decimals = 7,
  maxFrac,
  trim,
  className,
  title,
}: {
  value: string | bigint
  symbol?: string
  decimals?: number
  maxFrac?: number
  trim?: boolean
  className?: string
  title?: string
}) {
  const formatted = formatUnits(value, decimals, { maxFrac, trim })
  return (
    <span className={cn('num', className)} title={title ?? formatted}>
      {formatted}
      {symbol ? <span className="ml-1 font-sans text-[0.8em] font-medium text-muted">{symbol}</span> : null}
    </span>
  )
}

export function TokenAmount(props: { value: string | bigint; symbol: string; className?: string; maxFrac?: number }) {
  return <span className={cn('num', props.className)}>{formatToken(props.value, props.symbol, { maxFrac: props.maxFrac })}</span>
}
