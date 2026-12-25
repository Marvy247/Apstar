'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { ArrowRight, Inbox, ReceiptText, ShieldAlert, Wallet } from 'lucide-react'
import { Amount } from '@/components/common/amount'
import { Chip, DemoBadge, StatusBadge } from '@/components/common/badges'
import { EmptyState } from '@/components/common/empty-state'
import { PageHeader } from '@/components/common/page-header'
import { Button } from '@/components/ui/button'
import { useWallet } from '@/components/wallet/wallet-provider'
import { formatBps, formatDuration, formatTimestamp } from '@/lib/format'
import type { TradeRow } from '@/lib/view-models'
import { cn } from '@/lib/utils'

type Tab = 'all' | 'borrower' | 'lender' | 'action'

export function BlotterClient({ rows, now }: { rows: TradeRow[]; now: number }) {
  const [tab, setTab] = useState<Tab>('all')
  const { status } = useWallet()
  const connected = status === 'connected'

  const filtered = useMemo(() => {
    if (tab === 'action') return rows.filter((r) => r.nextAction !== 'View' && r.nextAction !== 'Closed out')
    return rows
  }, [rows, tab])

  const actionCount = rows.filter((r) => r.nextAction !== 'View' && r.nextAction !== 'Closed out').length
  const open = rows.filter((r) => r.status === 'Open' || r.status === 'MarginCalled')
  const totalDebt = rows.reduce((acc, r) => acc + BigInt(r.debt), 0n)

  const tabs: { key: Tab; label: string; count?: number }[] = [
    { key: 'all', label: 'All positions', count: rows.length },
    { key: 'borrower', label: 'As borrower' },
    { key: 'lender', label: 'As lender' },
    { key: 'action', label: 'Needs action', count: actionCount },
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Your book"
        title="Blotter"
        description="Every repo you are party to, with the next action the contract allows. Holds, margin deadlines and close-outs surface here."
        actions={
          <>
            <DemoBadge />
            <Button asChild className="h-9 gap-2">
              <Link href="/desk">Find liquidity <ArrowRight className="size-3.5" /></Link>
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: 'Open repos', value: String(open.length), sub: 'across both roles' },
          { label: 'Aggregate debt', value: <Amount value={totalDebt} symbol="TUSDC" maxFrac={0} />, sub: 'principal + accrued' },
          { label: 'Needs action', value: String(actionCount), sub: 'holds, margin or close-out' },
          { label: 'Holds', value: String(rows.reduce((a, r) => a + r.holds, 0)), sub: 'waiting for authorization' },
        ].map((s) => (
          <div key={s.label} className="surface-card p-4">
            <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-faint">{s.label}</p>
            <p className="num mt-2 text-[20px] font-semibold text-ink">{s.value}</p>
            <p className="mt-1 text-[10px] text-faint">{s.sub}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-1 border-b border-line">
        {tabs.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={cn('relative px-3 py-2.5 text-[12px] transition-colors', tab === t.key ? 'text-ink' : 'text-muted hover:text-ink')}
          >
            <span className="flex items-center gap-1.5">
              {t.label}
              {typeof t.count === 'number' ? (
                <span className={cn('rounded px-1.5 py-0.5 text-[9px]', tab === t.key ? 'bg-primary/15 text-primary' : 'bg-surface-2 text-faint')}>{t.count}</span>
              ) : null}
            </span>
            {tab === t.key ? <span className="absolute inset-x-2 -bottom-px h-px bg-primary" /> : null}
          </button>
        ))}
        {!connected ? (
          <span className="ml-auto flex items-center gap-1.5 pb-2 text-[10px] text-faint">
            <Wallet className="size-3" /> Demo view — connect to scope by party
          </span>
        ) : null}
      </div>

      {filtered.length === 0 ? (
        <EmptyState icon={Inbox} title="Nothing here yet" description="Once you open or fund a repo it appears in this blotter with its live quote." action={<Button asChild size="sm"><Link href="/desk">Browse offers</Link></Button>} />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-line bg-surface/40">
          <div className="hidden grid-cols-[0.6fr_1fr_0.9fr_0.6fr_0.9fr_0.9fr_0.6fr_1fr] gap-3 border-b border-line bg-surface-2/50 px-5 py-3 text-[9px] font-semibold uppercase tracking-[0.12em] text-faint lg:grid">
            <span>Repo</span><span>Counterparty</span><span>Principal</span><span>Rate</span><span>Maturity</span><span>Debt</span><span>Ratio</span><span>Next</span>
          </div>
          {filtered.map((row) => (
            <Link
              key={row.id}
              href={`/trades/${row.id}`}
              className="group grid grid-cols-2 gap-3 border-b border-line px-4 py-4 transition-colors last:border-0 hover:bg-surface-2/30 lg:grid-cols-[0.6fr_1fr_0.9fr_0.6fr_0.9fr_0.9fr_0.6fr_1fr] lg:items-center lg:px-5"
            >
              <div className="flex items-center gap-2">
                <span className="num text-[12px] text-ink">#{row.id}</span>
                <StatusBadge status={row.status} className="hidden lg:inline-flex" />
              </div>
              <div>
                <p className="text-[12px] text-ink">{row.borrowerLabel}</p>
                <p className="text-[10px] text-faint">{row.pair}</p>
              </div>
              <p className="num text-right text-[12px] text-ink lg:text-left"><Amount value={row.principal} symbol="TUSDC" maxFrac={0} /></p>
              <p className="num text-[12px] text-primary">{formatBps(row.rateBps)}</p>
              <div>
                <p className="num text-[11px] text-muted">{formatTimestamp(row.maturityTs, { year: undefined })}</p>
                <p className="text-[10px] text-faint">{formatDuration(Math.max(0, row.maturityTs - now))}</p>
              </div>
              <p className="num text-right text-[12px] text-muted lg:text-left"><Amount value={row.debt} symbol="TUSDC" maxFrac={2} /></p>
              <p className={cn('num text-[12px]', row.ratioBps >= 10_100 ? 'text-success' : 'text-accent')}>{formatBps(row.ratioBps)}</p>
              <div className="col-span-2 flex items-center justify-between gap-2 lg:col-span-1">
                <Chip tone={row.nextActionTone === 'danger' ? 'danger' : row.nextActionTone === 'warning' ? 'warning' : row.nextActionTone === 'primary' ? 'primary' : 'neutral'}>
                  {row.nextAction}
                </Chip>
                <ArrowRight className="size-3.5 text-faint transition-transform group-hover:translate-x-0.5" />
              </div>
            </Link>
          ))}
        </div>
      )}

      <div className="grid gap-3 md:grid-cols-2">
        <div className="rounded-xl border border-line bg-surface/40 p-4">
          <div className="flex items-center gap-2">
            <ShieldAlert className="size-4 text-accent" />
            <p className="text-[11px] font-medium text-ink">Margin lifecycle</p>
          </div>
          <p className="mt-2 text-[10px] leading-relaxed text-muted">
            A margin call gives the borrower a one-hour deadline. A partial top-up keeps the deadline; reaching 101%
            clears the call.
          </p>
        </div>
        <div className="rounded-xl border border-line bg-surface/40 p-4">
          <div className="flex items-center gap-2">
            <ReceiptText className="size-4 text-primary" />
            <p className="text-[11px] font-medium text-ink">Close-out is deterministic</p>
          </div>
          <p className="mt-2 text-[10px] leading-relaxed text-muted">
            At maturity plus grace, the lender receives collateral worth the debt at the current NAV; any excess returns
            to the borrower. No auction, no bot.
          </p>
        </div>
      </div>
    </div>
  )
}
