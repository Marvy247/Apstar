import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

export function Stat({
  label,
  value,
  sub,
  icon,
  tone = 'default',
  className,
}: {
  label: string
  value: ReactNode
  sub?: ReactNode
  icon?: ReactNode
  tone?: 'default' | 'primary' | 'warning'
  className?: string
}) {
  return (
    <div className={cn('surface-card relative overflow-hidden p-5', className)}>
      <div className="flex items-start justify-between gap-3">
        <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-faint">{label}</p>
        {icon ? (
          <span
            className={cn(
              'flex size-7 items-center justify-center rounded-lg border',
              tone === 'primary' && 'border-primary/20 bg-primary/10 text-primary',
              tone === 'warning' && 'border-accent/20 bg-accent/10 text-accent',
              tone === 'default' && 'border-line bg-surface-2 text-muted',
            )}
          >
            {icon}
          </span>
        ) : null}
      </div>
      <div className="mt-3 text-[24px] font-semibold tracking-[-0.02em] text-ink">{value}</div>
      {sub ? <div className="mt-1.5 text-[11px] text-muted">{sub}</div> : null}
    </div>
  )
}
