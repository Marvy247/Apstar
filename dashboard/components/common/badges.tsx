import type { OfferStatus, TradeStatus } from '@/lib/types'
import { cn } from '@/lib/utils'

const tradeStyles: Record<TradeStatus, string> = {
  Open: 'border-primary/25 bg-primary/10 text-primary',
  MarginCalled: 'border-accent/30 bg-accent/10 text-accent',
  Closed: 'border-line-strong bg-surface-2 text-muted',
  Defaulted: 'border-danger/30 bg-danger/10 text-danger',
}

const offerStyles: Record<OfferStatus, string> = {
  Open: 'border-success/25 bg-success/10 text-success',
  Filled: 'border-line-strong bg-surface-2 text-muted',
  Cancelled: 'border-line-strong bg-surface-2 text-faint',
}

export function StatusBadge({ status, kind = 'trade', className }: { status: TradeStatus | OfferStatus; kind?: 'trade' | 'offer'; className?: string }) {
  const style = kind === 'trade' ? tradeStyles[status as TradeStatus] : offerStyles[status as OfferStatus]
  const label = status === 'MarginCalled' ? 'Margin called' : status
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium', style, className)}>
      <span
        className={cn(
          'size-1.5 rounded-full',
          status === 'Open' && 'bg-success',
          status === 'MarginCalled' && 'bg-accent',
          status === 'Defaulted' && 'bg-danger',
          status === 'Closed' && 'bg-faint',
          status === 'Filled' && 'bg-faint',
          status === 'Cancelled' && 'bg-faint',
        )}
      />
      {label}
    </span>
  )
}

export function Chip({ children, tone = 'neutral', className }: { children: React.ReactNode; tone?: 'neutral' | 'primary' | 'success' | 'warning' | 'danger' | 'info'; className?: string }) {
  const tones = {
    neutral: 'border-line bg-surface-2 text-muted',
    primary: 'border-primary/25 bg-primary/10 text-primary',
    success: 'border-success/25 bg-success/10 text-success',
    warning: 'border-accent/25 bg-accent/10 text-accent',
    danger: 'border-danger/25 bg-danger/10 text-danger',
    info: 'border-info/25 bg-info/10 text-info',
  }
  return <span className={cn('inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium', tones[tone], className)}>{children}</span>
}

export function DemoBadge({ className }: { className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-full border border-accent/25 bg-accent/[0.08] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-accent', className)}>
      <span className="size-1.5 rounded-full bg-accent animate-pulse-soft" />
      Testnet demo
    </span>
  )
}
