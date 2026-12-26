import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import {
  ArrowLeft,
  ArrowUpRight,
  CalendarClock,
  ChartNoAxesCombined,
  CircleDollarSign,
  Clock,
  Coins,
  Percent,
  ShieldCheck,
  Wallet,
} from 'lucide-react'
import { loadDeployment } from '@apstar/config'
import { AppShell } from '@/components/app-shell'
import { Amount } from '@/components/common/amount'
import { Chip, StatusBadge } from '@/components/common/badges'
import { Stat } from '@/components/common/stat'
import { HoldsCard } from '@/components/trade/holds-card'
import { NavChart } from '@/components/trade/nav-chart'
import { TradeActions } from '@/components/trade/trade-actions'
import { getNav, getTrade } from '@/lib/data'
import { formatAddress, formatBps, formatDuration, formatNav, formatTimestamp, formatToken, relativeTime } from '@/lib/format'

export const dynamic = 'force-dynamic'

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params
  return { title: `Repo #${id}` }
}

export default async function TradePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const [result, navResult] = await Promise.all([getTrade(Number(id)), getNav()])
  if (!result) notFound()
  const { trade, quote, events } = result.data
  const nav = navResult.data
  const manifest = loadDeployment()
  const resolutionSecs = manifest.feeds.demo.resolution
  const resolutionLabel =
    resolutionSecs >= 60 && resolutionSecs % 60 === 0 ? `${resolutionSecs / 60} min` : `${resolutionSecs} s`
  const firstPrice = nav.history[0]?.price
  const changeBps =
    firstPrice && firstPrice !== '0' ? Number(((BigInt(nav.price) - BigInt(firstPrice)) * 10_000n) / BigInt(firstPrice)) : 0
  const changeLabel = nav.history.length > 1 ? `${changeBps >= 0 ? '+' : ''}${(changeBps / 100).toFixed(2)}%` : '—'
  const pair = `${trade.collateralCode}/${trade.cashCode}`

  return (
    <AppShell>
      <div className="space-y-6">
        <div>
          <Link href="/blotter" className="inline-flex items-center gap-1.5 text-[11px] text-faint transition-colors hover:text-muted">
            <ArrowLeft className="size-3.5" /> Back to blotter
          </Link>
          <div className="mt-3 flex flex-col justify-between gap-4 border-b border-line pb-6 md:flex-row md:items-end">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-[30px] font-semibold tracking-[-0.035em] text-ink">Repo #{trade.id}</h1>
                <StatusBadge status={trade.status} />
                <Chip tone="primary">{pair}</Chip>
                {trade.holds.length > 0 ? <Chip tone="warning">{trade.holds.length} holds</Chip> : null}
              </div>
              <p className="mt-2 text-[12px] text-muted">
                Opened {formatTimestamp(trade.openTs)} by {trade.borrowerLabel} · matures {formatTimestamp(trade.maturityTs)} (
                {formatDuration(quote.secondsToMaturity)})
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-[10px] text-faint">
              <span className="flex items-center gap-1.5"><ShieldCheck className="size-3 text-success" /> NAV guard 36h</span>
              <span className="flex items-center gap-1.5"><Wallet className="size-3" /> Non-custodial</span>
            </div>
          </div>
        </div>

        {trade.status === 'Defaulted' ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-danger/25 bg-danger/[0.05] px-4 py-3">
            <p className="text-[11px] text-danger/90">
              Closed out at NAV after maturity + grace. The lender received collateral worth the debt; the remainder is
              held because the issuer deauthorized the recipients.
            </p>
            <Link href={`/trades/${trade.id}#holds`} className="text-[11px] font-medium text-danger hover:underline">Review holds</Link>
          </div>
        ) : null}

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
          <Stat label="Principal" value={<Amount value={quote.principal} symbol={trade.cashCode} maxFrac={0} />} icon={<CircleDollarSign className="size-3.5" />} />
          <Stat label="Accrued interest" value={<Amount value={quote.accruedInterest} symbol={trade.cashCode} />} sub="actual/360 · 1-day min" icon={<Percent className="size-3.5" />} />
          <Stat label="Debt" value={<Amount value={quote.debt} symbol={trade.cashCode} />} icon={<Coins className="size-3.5" />} />
          <Stat label="Collateral" value={<Amount value={quote.collateralAmount} symbol={trade.collateralCode} maxFrac={4} />} icon={<ShieldCheck className="size-3.5" />} />
          <Stat label="Collateral value" value={<Amount value={quote.collateralValue} symbol={trade.cashCode} />} sub={`NAV ${formatNav(quote.nav)}`} icon={<ChartNoAxesCombined className="size-3.5" />} />
          <Stat
            label="Collateral ratio"
            value={formatBps(quote.ratioBps)}
            sub={quote.ratioBps >= 10_100 ? 'Healthy' : 'Below 101% requirement'}
            tone={quote.ratioBps >= 10_100 ? 'primary' : 'warning'}
            icon={<CalendarClock className="size-3.5" />}
          />
        </div>

        <div className="grid gap-5 lg:grid-cols-[1.55fr_1fr] lg:items-start">
          <div className="space-y-5">
            <div className="surface-card overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3.5">
                <div>
                  <h2 className="text-[12px] font-semibold text-ink">NAV · TBILL</h2>
                  <p className="mt-0.5 text-[10px] text-faint">{nav.source} · published {relativeTime(nav.ts)}</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="num text-lg font-semibold text-ink">{formatNav(nav.price)}</span>
                  <Chip tone={nav.history.length > 1 ? (changeBps >= 0 ? 'success' : 'danger') : 'neutral'}>{changeLabel}</Chip>
                </div>
              </div>
              <div className="px-2 pb-2 pt-4">
                <NavChart history={nav.history} />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-5 py-3 text-[10px] text-faint">
                <span>24 hours · resolution {resolutionLabel} · stale after 36h</span>
                <span className="flex items-center gap-1"><Clock className="size-3" /> Age {nav.ageSecs}s</span>
              </div>
            </div>

            <div className="surface-card overflow-hidden">
              <div className="border-b border-line px-5 py-3.5">
                <h2 className="text-[12px] font-semibold text-ink">Terms</h2>
              </div>
              <dl className="grid gap-x-6 gap-y-3.5 px-5 py-4 text-[11px] sm:grid-cols-2">
                {[
                  ['Lender', `${trade.lenderLabel} · ${formatAddress(trade.lender)}`],
                  ['Borrower', `${trade.borrowerLabel} · ${formatAddress(trade.borrower)}`],
                  ['Fixed rate', formatBps(trade.rateBps)],
                  ['Haircut', formatBps(trade.haircutBps)],
                  ['Maintenance', formatBps(trade.maintenanceBps + 10_000)],
                  ['Day count', 'actual/360 · 1-day minimum'],
                  ['Open NAV', formatNav(trade.navOpen)],
                  ['Maturity', formatTimestamp(trade.maturityTs)],
                  ['Interest paid', trade.interestPaid === '0' ? '—' : formatToken(trade.interestPaid, trade.cashCode)],
                  ['Fee paid', trade.feePaid === '0' ? '—' : formatToken(trade.feePaid, trade.cashCode)],
                ].map(([label, value]) => (
                  <div key={label} className="flex items-baseline justify-between gap-3 border-b border-line/60 pb-2">
                    <dt className="text-faint">{label}</dt>
                    <dd className="num text-right text-muted">{value}</dd>
                  </div>
                ))}
              </dl>
            </div>

            <div id="holds">
              <HoldsCard holds={trade.holds} tradeId={trade.id} />
            </div>

            <div className="surface-card overflow-hidden">
              <div className="border-b border-line px-5 py-3.5">
                <h2 className="text-[12px] font-semibold text-ink">Event timeline</h2>
              </div>
              <ol className="px-5 py-4">
                {events.map((event, i) => (
                  <li key={event.id} className="relative flex gap-3 pb-5 last:pb-0">
                    {i < events.length - 1 ? <span className="absolute left-[5px] top-3 h-full w-px bg-line" /> : null}
                    <span className="relative mt-1 size-[11px] shrink-0 rounded-full border-2 border-surface bg-primary" />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-[11px] font-medium text-ink">{event.label}</p>
                        <span className="text-[10px] text-faint">{formatTimestamp(event.ts)}</span>
                      </div>
                      {event.detail ? <p className="mt-0.5 text-[10px] leading-relaxed text-muted">{event.detail}</p> : null}
                      <div className="mt-1 flex items-center gap-2 text-[9px] text-faint">
                        <span className="num">{event.kind}</span>
                        <span>·</span>
                        {event.txHash ? (
                          <a className="flex items-center gap-0.5 text-primary hover:underline" href={`https://stellar.expert/explorer/testnet/tx/${event.txHash}`} target="_blank" rel="noreferrer">
                            {event.txHash.slice(0, 8)}… <ArrowUpRight className="size-2.5" />
                          </a>
                        ) : (
                          <span>fixture — no transaction hash yet</span>
                        )}
                      </div>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          </div>

          <div className="space-y-4 lg:sticky lg:top-20">
            <TradeActions trade={trade} quote={quote} />
            <div className="rounded-xl border border-line bg-surface/40 p-4">
              <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-faint">Authoritative numbers</p>
              <p className="mt-1.5 text-[10px] leading-relaxed text-muted">
                Every figure above comes from <code className="rounded bg-surface-2 px-1 py-0.5 text-[10px] text-primary">quote()</code>.
                The UI does not accrue interest locally; it refreshes the on-chain view.
              </p>
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  )
}
