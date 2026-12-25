import { ArrowDown, ArrowRight, CheckCircle2, ShieldCheck } from 'lucide-react'
import { Amount } from '@/components/common/amount'
import { Chip } from '@/components/common/badges'

export function RepoTicket() {
  return (
    <div className="relative">
      <div className="absolute -inset-6 -z-10 rounded-[2rem] bg-primary/[0.06] blur-2xl" />
      <div className="surface-card overflow-hidden">
        <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
          <div className="flex items-center gap-2">
            <span className="size-1.5 rounded-full bg-success" />
            <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted">Live offer · #1</span>
          </div>
          <Chip tone="primary">TBILL</Chip>
        </div>

        <div className="space-y-4 px-5 py-5">
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="text-[10px] uppercase tracking-[0.14em] text-faint">You borrow</p>
              <p className="mt-1 text-[30px] font-semibold leading-none text-ink">
                <Amount value="1000000000000" symbol="TUSDC" />
              </p>
            </div>
            <div className="text-right">
              <p className="text-[10px] uppercase tracking-[0.14em] text-faint">Rate</p>
              <p className="num mt-1 text-lg font-semibold text-primary">5.25%</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-line bg-surface-2/50 p-3">
              <p className="text-[10px] uppercase tracking-[0.12em] text-faint">Collateral in</p>
              <p className="num mt-1.5 text-sm font-medium text-ink">
                <Amount value="1020000000000" symbol="TBILL" />
              </p>
            </div>
            <div className="rounded-xl border border-line bg-surface-2/50 p-3">
              <p className="text-[10px] uppercase tracking-[0.12em] text-faint">Term</p>
              <p className="num mt-1.5 text-sm font-medium text-ink">7 days</p>
            </div>
          </div>

          <div className="relative flex items-center justify-center py-1">
            <div className="absolute inset-x-0 top-1/2 h-px bg-line" />
            <span className="relative z-10 flex items-center gap-1.5 rounded-full border border-primary/25 bg-surface px-2.5 py-1 text-[9px] font-semibold uppercase tracking-[0.14em] text-primary">
              <ShieldCheck className="size-3" /> Atomic DvP · one tx
            </span>
          </div>

          <div className="rounded-xl border border-line bg-surface-2/50 p-3">
            <p className="text-[10px] uppercase tracking-[0.12em] text-faint">What the borrower keeps</p>
            <p className="mt-1.5 flex items-center gap-2 text-sm text-ink">
              <CheckCircle2 className="size-4 text-success" />
              The TBILL position, and its yield
            </p>
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-line bg-surface-2/30 px-5 py-3">
          <div className="flex items-center gap-2 text-[10px] text-faint">
            <span className="flex size-5 items-center justify-center rounded-full bg-primary/15 text-primary">
              <ArrowDown className="size-3" />
            </span>
            NAV 1.0000 · checked on-chain
          </div>
          <span className="flex items-center gap-1 text-[10px] font-medium text-muted">
            Preview <ArrowRight className="size-3" />
          </span>
        </div>
      </div>
    </div>
  )
}
