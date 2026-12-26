'use client'

import { useState } from 'react'
import { ArrowRight, BadgeCheck, Calculator, Clock, RefreshCcw, ShieldAlert, ShieldCheck, TimerReset, TrendingUp, Unlock, Wallet } from 'lucide-react'
import { toast } from 'sonner'
import { Amount } from '@/components/common/amount'
import { Chip } from '@/components/common/badges'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useWallet } from '@/components/wallet/wallet-provider'
import { useDeskAction } from '@/hooks/use-apstar'
import { WalletDialog } from '@/components/wallet/wallet-dialog'
import { formatBps, formatDuration, formatTimestamp, formatUnits } from '@/lib/format'
import { defaultClaim } from '@/lib/math'
import type { Quote, Trade } from '@/lib/types'

type ActionKind = 'close' | 'margin' | 'topup' | 'claim' | 'roll' | null

export function TradeActions({ trade, quote }: { trade: Trade; quote: Quote }) {
  const { status, mode } = useWallet()
  const connected = status === 'connected'
  const [action, setAction] = useState<ActionKind>(null)
  const [topUp, setTopUp] = useState('')
  const deskAction = useDeskAction()

  const healthyBps = 10_100
  const ratio = quote.ratioBps
  const healthPct = Math.min(100, Math.round((ratio / healthyBps) * 100))
  const isDefaulted = trade.status === 'Defaulted'
  const isClosed = trade.status === 'Closed'

  const actions = [
    {
      key: 'close' as const,
      label: 'Close repo',
      desc: 'Repay principal + interest, release collateral',
      icon: BadgeCheck,
      enabled: quote.canClose,
      primary: true,
    },
    {
      key: 'margin' as const,
      label: 'Margin call',
      desc: 'Formal demand with a 1-hour deadline',
      icon: ShieldAlert,
      enabled: quote.canMarginCall,
    },
    {
      key: 'topup' as const,
      label: 'Top up collateral',
      desc: quote.topUpNeeded > 0n ? `Add ${formatUnits(quote.topUpNeeded)} TBILL to reach 101%` : 'Position already above 101%',
      icon: TrendingUp,
      enabled: quote.canTopUp,
    },
    {
      key: 'roll' as const,
      label: 'Roll maturity',
      desc: 'Extend at a new rate, interest settled in cash',
      icon: RefreshCcw,
      enabled: quote.canRoll,
    },
    {
      key: 'claim' as const,
      label: 'Claim default',
      desc: 'Close out at NAV, return any excess',
      icon: Unlock,
      enabled: quote.canClaimDefault,
    },
  ].filter((a) => a.key !== 'claim' || quote.canClaimDefault || isDefaulted)

  function run(kind: Exclude<ActionKind, null>, label: string) {
    setAction(null)
    if (mode === 'demo') {
      toast.success(`Demo: ${label}`, { description: 'Demo session: nothing is signed or sent.' })
      return
    }
    const tradeId = BigInt(trade.id)
    const actionInput =
      kind === 'close'
        ? ({ kind: 'close', tradeId } as const)
        : kind === 'margin'
          ? ({ kind: 'marginCall', tradeId } as const)
          : kind === 'claim'
            ? ({ kind: 'claimDefault', tradeId } as const)
            : kind === 'topup'
              ? ({ kind: 'topUp', tradeId, amount: BigInt(Math.round(Number(topUp || 0) * 1e7)) } as const)
              : ({ kind: 'roll', tradeId, lender: trade.lender, newRateBps: 550, newTermSecs: 604800 } as const)
    deskAction.mutate({ action: actionInput, label })
  }

  return (
    <div className="surface-card overflow-hidden">
      <div className="border-b border-line p-5">
        <div className="flex items-center justify-between">
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-faint">Position health</p>
          <Chip tone={ratio >= healthyBps ? 'success' : 'warning'}>{formatBps(ratio)}</Chip>
        </div>
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-surface-3">
          <div
            className={`h-full rounded-full ${ratio >= healthyBps ? 'bg-success' : 'bg-accent'}`}
            style={{ width: `${healthPct}%` }}
          />
        </div>
        <div className="mt-2 flex justify-between text-[10px] text-faint">
          <span>Required 101.00%</span>
          <span>{quote.topUpNeeded > 0n ? `${formatUnits(quote.topUpNeeded, 7, { maxFrac: 2 })} TBILL short` : 'No top-up needed'}</span>
        </div>
      </div>

      <div className="space-y-2 p-4">
        {actions.map((a) => (
          <button
            key={a.key}
            disabled={!a.enabled}
            onClick={() => {
              if (a.key === 'topup') setTopUp(formatUnits(quote.topUpNeeded, 7, { trim: true }))
              setAction(a.key)
            }}
            className={`group flex w-full items-center gap-3 rounded-xl border p-3 text-left transition-colors ${
              a.enabled
                ? a.primary
                  ? 'border-primary/30 bg-primary/[0.08] hover:border-primary/50'
                  : 'border-line bg-surface-2/40 hover:border-line-strong'
                : 'cursor-not-allowed border-line/60 bg-surface-2/20 opacity-45'
            }`}
          >
            <span className={`flex size-8 items-center justify-center rounded-lg border ${a.enabled ? 'border-line bg-surface text-primary' : 'border-line text-faint'}`}>
              <a.icon className="size-3.5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[12px] font-medium text-ink">{a.label}</span>
              <span className="block truncate text-[10px] text-faint">{a.desc}</span>
            </span>
            <ArrowRight className="size-3.5 text-faint transition-transform group-hover:translate-x-0.5" />
          </button>
        ))}
        {isClosed ? (
          <p className="rounded-lg border border-line bg-surface-2/40 p-3 text-[10px] leading-relaxed text-faint">
            This repo is closed. The collateral has been returned and the position is final.
          </p>
        ) : null}
      </div>

      <div className="border-t border-line px-5 py-4">
        {connected ? (
          <p className="flex items-center gap-1.5 text-[10px] text-faint">
            <ShieldCheck className="size-3 text-success" /> {deskAction.isPending || deskAction.tx.stage === 'signing' || deskAction.tx.stage === 'polling' ? deskAction.tx.message ?? 'Sending…' : mode === 'demo' ? 'Demo session — actions are simulated' : 'Wallet connected'}
          </p>
        ) : (
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-[10px] text-faint"><Wallet className="size-3" /> Connect to act</span>
            <WalletDialog>
              <Button size="sm" variant="outline" className="h-7 border-line-strong bg-transparent text-[11px]">Connect</Button>
            </WalletDialog>
          </div>
        )}
      </div>

      <ActionDialog kind={action} trade={trade} quote={quote} topUp={topUp} setTopUp={setTopUp} onClose={() => setAction(null)} onRun={run} />
    </div>
  )
}

function ActionDialog({
  kind,
  trade,
  quote,
  topUp,
  setTopUp,
  onClose,
  onRun,
}: {
  kind: ActionKind
  trade: Trade
  quote: Quote
  topUp: string
  setTopUp: (v: string) => void
  onClose: () => void
  onRun: (kind: Exclude<ActionKind, null>, label: string) => void
}) {
  const titles: Record<Exclude<ActionKind, null>, string> = {
    close: 'Repay and release collateral',
    margin: 'Call for more collateral',
    topup: 'Top up collateral',
    claim: 'Close out the default',
    roll: 'Roll the repo',
  }
  const label = kind ? titles[kind] : ''

  return (
    <Dialog open={!!kind} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-md border-line-strong bg-surface p-0">
        <DialogHeader className="border-b border-line px-6 pb-4 pt-6">
          <DialogTitle className="flex items-center gap-2 text-base">
            <Calculator className="size-4 text-primary" /> {label}
          </DialogTitle>
          <DialogDescription className="text-xs text-muted">Trade #{trade.id} · {trade.collateralCode}/{trade.cashCode}</DialogDescription>
        </DialogHeader>

        <div className="space-y-4 px-6 py-5">
          {kind === 'close' ? (
            <div className="space-y-2 rounded-xl border border-line bg-surface-2/40 p-4">
              <Row label="Principal" value={<Amount value={quote.principal} symbol={trade.cashCode} />} />
              <Row label="Interest (1-day minimum)" value={<Amount value={quote.accruedInterest} symbol={trade.cashCode} />} />
              <Row label="Desk fee" value={<Amount value={quote.fee} symbol={trade.cashCode} />} muted />
              <div className="h-px bg-line" />
              <Row label="You pay" value={<Amount value={quote.debt} symbol={trade.cashCode} />} strong />
              <Row label="Collateral returned" value={<Amount value={quote.collateralAmount} symbol={trade.collateralCode} />} />
            </div>
          ) : null}

          {kind === 'margin' ? (
            <div className="space-y-3">
              <div className="rounded-xl border border-line bg-surface-2/40 p-4 text-[11px] leading-relaxed text-muted">
                The ratio is <span className="text-ink">{formatBps(quote.ratioBps)}</span>, below the 101.00% requirement. A margin call
                starts a deadline of {formatDuration(3600)}.
              </div>
              <Row label="Deadline" value={formatTimestamp(Math.floor(Date.now() / 1000) + 3600)} />
            </div>
          ) : null}

          {kind === 'topup' ? (
            <div className="space-y-3">
              <Label className="text-[10px] uppercase tracking-[0.12em] text-faint">Collateral to add (TBILL)</Label>
              <Input value={topUp} onChange={(e) => setTopUp(e.target.value.replace(/[^0-9.]/g, ''))} className="num h-10 border-line bg-surface-2" />
              <p className="text-[10px] text-faint">
                Required to reach 101%: <span className="num text-muted">{formatUnits(quote.topUpNeeded)} TBILL</span>
              </p>
              <Row label="New ratio (estimate)" value={`${formatBps(10_100)}`} />
            </div>
          ) : null}

          {kind === 'claim' ? (
            <div className="space-y-2 rounded-xl border border-line bg-surface-2/40 p-4">
              <Row label="Debt at NAV" value={<Amount value={quote.debt} symbol={trade.cashCode} />} />
              <Row label="Lender receives" value={<Amount value={defaultClaim(quote.debt, quote.nav)} symbol={trade.collateralCode} />} />
              <Row label="Borrower excess" value={quote.collateralAmount > defaultClaim(quote.debt, quote.nav) ? <Amount value={quote.collateralAmount - defaultClaim(quote.debt, quote.nav)} symbol={trade.collateralCode} /> : '—'} muted />
              <p className="pt-1 text-[10px] leading-relaxed text-faint">
                Capped at the desk’s holdings; any shortfall is recorded on-chain. If a recipient is deauthorized, the
                transfer becomes a visible hold.
              </p>
            </div>
          ) : null}

          {kind === 'roll' ? (
            <div className="space-y-3">
              <Row label="Interest due now" value={<Amount value={quote.accruedInterest} symbol={trade.cashCode} />} />
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="text-[10px] uppercase tracking-[0.12em] text-faint">New rate (%)</Label>
                  <Input defaultValue="5.50" className="num mt-1.5 h-9 border-line bg-surface-2" />
                </div>
                <div>
                  <Label className="text-[10px] uppercase tracking-[0.12em] text-faint">New term</Label>
                  <Input defaultValue="7 days" readOnly className="mt-1.5 h-9 border-line bg-surface-2 text-muted" />
                </div>
              </div>
              <p className="text-[10px] text-faint">Both signatures required: borrower (source) and lender (auth entry).</p>
            </div>
          ) : null}
        </div>

        <DialogFooter className="border-t border-line px-6 py-4">
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button onClick={() => kind && onRun(kind, label)} disabled={!kind || (kind === 'topup' && !(Number(topUp) > 0))}>
            Simulate & sign <ArrowRight className="size-4" />
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function Row({ label, value, muted, strong }: { label: string; value: React.ReactNode; muted?: boolean; strong?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-4 text-[11px]">
      <span className={muted ? 'text-faint' : 'text-muted'}>{label}</span>
      <span className={`num text-right ${strong ? 'text-[13px] font-semibold text-ink' : muted ? 'text-faint' : 'text-ink'}`}>{value}</span>
    </div>
  )
}
