import { ArrowDown, ArrowRight, CheckCircle2, ShieldCheck } from 'lucide-react'
import { Amount } from '@/components/common/amount'
import { Chip } from '@/components/common/badges'
import { formatBps, formatDuration, formatNav } from '@/lib/format'
import { collateralRequired } from '@/lib/math'
import type { NavSnapshot, Offer } from '@/lib/types'

export function RepoTicket({ offer, nav }: { offer?: Offer; nav?: NavSnapshot }) {
  const data =
    offer && nav
      ? {
          title: `Live offer · #${offer.id}`,
          example: false,
          principal: offer.remaining,
          rateBps: offer.rateBps,
          termSecs: offer.termSecs,
          cashCode: offer.cashCode,
          collateralCode: offer.collateralCode,
          collateral: collateralRequired(BigInt(offer.remaining), offer.haircutBps, BigInt(nav.price)).toString(),
          navLabel: `NAV ${formatNav(nav.price)} · live SEP-40 feed`,
        }
      : {
          title: 'Example repo',
          example: true,
          principal: '1000000000000',
          rateBps: 525,
          termSecs: 604_800,
          cashCode: 'TUSDC',
          collateralCode: 'TBILL',
          collateral: '1020000000000',
          navLabel: 'Illustrative terms · open the desk for live offers',
        }

  return (
    <div className="relative">
      <div className="absolute -inset-6 -z-10 rounded-[2rem] bg-primary/[0.06] blur-2xl" />
      <div className="surface-card overflow-hidden">
        <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
          <div className="flex items-center gap-2">
            <span className="size-1.5 rounded-full bg-success" />
            <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted">{data.title}</span>
          </div>
          <Chip tone="primary">{data.collateralCode}</Chip>
        </div>

        <div className="space-y-4 px-5 py-5">
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="text-[10px] uppercase tracking-[0.14em] text-faint">You borrow</p>
              <p className="mt-1 text-[30px] font-semibold leading-none text-ink">
                <Amount value={data.principal} symbol={data.cashCode} />
              </p>
            </div>
            <div className="text-right">
              <p className="text-[10px] uppercase tracking-[0.14em] text-faint">Rate</p>
              <p className="num mt-1 text-lg font-semibold text-primary">{formatBps(data.rateBps)}</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-line bg-surface-2/50 p-3">
              <p className="text-[10px] uppercase tracking-[0.12em] text-faint">Collateral in</p>
              <p className="num mt-1.5 text-sm font-medium text-ink">
                <Amount value={data.collateral} symbol={data.collateralCode} />
              </p>
            </div>
            <div className="rounded-xl border border-line bg-surface-2/50 p-3">
              <p className="text-[10px] uppercase tracking-[0.12em] text-faint">Term</p>
              <p className="num mt-1.5 text-sm font-medium text-ink">{formatDuration(data.termSecs)}</p>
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
            {data.navLabel}
          </div>
          <span className="flex items-center gap-1 text-[10px] font-medium text-muted">
            {data.example ? 'Preview' : 'Live'} <ArrowRight className="size-3" />
          </span>
        </div>
      </div>
    </div>
  )
}
