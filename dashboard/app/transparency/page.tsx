import type { Metadata } from 'next'
import { ArrowDownToLine, Check, CircleSlash, Clock, Database, Radio, ShieldCheck } from 'lucide-react'
import { AppShell } from '@/components/app-shell'
import { Chip } from '@/components/common/badges'
import { PageHeader } from '@/components/common/page-header'
import { Stat } from '@/components/common/stat'
import { NavChart } from '@/components/trade/nav-chart'
import { loadDeployment } from '@apstar/config'
import { getNav } from '@/lib/data'
import { formatNav, formatTimestamp, relativeTime } from '@/lib/format'

export const metadata: Metadata = { title: 'Transparency' }
export const dynamic = 'force-dynamic'

export default async function TransparencyPage() {
  const nav = (await getNav()).data
  const manifest = loadDeployment()
  const resolutionSecs = manifest.feeds.demo.resolution
  const resolutionLabel =
    resolutionSecs >= 60 && resolutionSecs % 60 === 0 ? `${resolutionSecs / 60} min` : `${resolutionSecs} s`
  const feeds = [
    {
      name: 'apstar_oracle',
      role: 'Demo NAV feed',
      status: 'active' as const,
      detail: `SEP-40, ${manifest.feeds.demo.decimals} decimals, ${resolutionLabel} resolution, bounded history of 288 points.`,
    },
    {
      name: 'Reflector',
      role: 'Production option',
      status: 'not-configured' as const,
      detail: 'Mainnet SEP-40 feed. The desk consumes the standard interface, so switching is a config value.',
    },
    {
      name: 'RedStone',
      role: 'Production option',
      status: 'not-configured' as const,
      detail: '47–55 feeds including USDY, BENJI, deJTRSY and CETES. Not wired in the hackathon build.',
    },
  ]
  const first = nav.history[0]?.price
  const changeBps = first && first !== '0' ? Number(((BigInt(nav.price) - BigInt(first)) * 10_000n) / BigInt(first)) : 0
  const changeLabel = nav.history.length > 1 ? `${changeBps >= 0 ? '+' : ''}${(changeBps / 100).toFixed(2)}%` : '—'
  const short = (id: string) => `${id.slice(0, 6)}…${id.slice(-4)}`
  return (
    <AppShell>
      <div className="space-y-7">
        <PageHeader
          eyebrow="Open data"
          title="Transparency"
          description="The NAV the desk actually reads, with its age, source and history. No interpolated prices, no hidden assumptions."
          actions={<Chip tone="warning">Demo oracle</Chip>}
        />

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat label="Current NAV" value={formatNav(nav.price)} sub={`${nav.ageSecs}s old`} icon={<Radio className="size-3.5" />} tone="primary" />
          <Stat label="History change" value={changeLabel} sub={nav.history.length > 1 ? `from ${formatNav(first ?? '0')}` : 'one point so far'} icon={<ArrowDownToLine className="size-3.5" />} />
          <Stat label="Resolution" value={resolutionLabel} sub="no interpolation" icon={<Clock className="size-3.5" />} />
          <Stat label="Staleness guard" value="36 h" sub="fail closed" icon={<ShieldCheck className="size-3.5" />} tone="warning" />
        </div>

        <div className="surface-card overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3.5">
            <div>
              <h2 className="text-[12px] font-semibold text-ink">TBILL / USD · NAV history</h2>
              <p className="mt-0.5 text-[10px] text-faint">{nav.source}</p>
            </div>
            <div className="flex items-center gap-2">
              <span className="num text-lg font-semibold text-ink">{formatNav(nav.price)}</span>
              <Chip tone={changeBps >= 0 ? 'success' : 'danger'}>{changeLabel}</Chip>
            </div>
          </div>
          <div className="px-2 pb-3 pt-5">
            <NavChart history={nav.history} height={320} />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-5 py-3 text-[10px] text-faint">
            <span>Last publish {formatTimestamp(nav.ts)} ({relativeTime(nav.ts)})</span>
            <span>{nav.history.length} points · pruned at 288</span>
          </div>
        </div>

        <div className="grid gap-5 lg:grid-cols-2">
          <div className="surface-card overflow-hidden">
            <div className="border-b border-line px-5 py-3.5">
              <h2 className="text-[12px] font-semibold text-ink">How the desk uses a NAV</h2>
            </div>
            <ol className="space-y-4 px-5 py-5">
              {[
                ['Open', 'The desk reads price and timestamp in the same invocation as the collateral transfer.'],
                ['Margin', 'Anyone can evaluate a ratio; a stale price reverts instead of guessing.'],
                ['Roll', 'Interest is settled in cash, then the health check runs at the current NAV.'],
                ['Close-out', 'Debt is converted to collateral units at the current NAV, capped at holdings.'],
              ].map(([title, body], i) => (
                <li key={title} className="flex gap-3">
                  <span className="num flex size-6 shrink-0 items-center justify-center rounded-full border border-primary/25 bg-primary/10 text-[10px] text-primary">{i + 1}</span>
                  <div>
                    <p className="text-[11px] font-medium text-ink">{title}</p>
                    <p className="mt-0.5 text-[10px] leading-relaxed text-muted">{body}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>

          <div className="surface-card overflow-hidden">
            <div className="border-b border-line px-5 py-3.5">
              <h2 className="text-[12px] font-semibold text-ink">Data sources</h2>
            </div>
            <div className="divide-y divide-line">
              {feeds.map((feed) => (
                <div key={feed.name} className="flex items-start gap-3 px-5 py-4">
                  <span className={`mt-0.5 flex size-7 items-center justify-center rounded-lg border ${feed.status === 'active' ? 'border-success/25 bg-success/10 text-success' : 'border-line bg-surface-2 text-faint'}`}>
                    {feed.status === 'active' ? <Check className="size-3.5" /> : <CircleSlash className="size-3.5" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="num text-[11px] text-ink">{feed.name}</p>
                      <Chip tone={feed.status === 'active' ? 'success' : 'neutral'}>{feed.status === 'active' ? 'Active' : 'Not configured'}</Chip>
                    </div>
                    <p className="mt-0.5 text-[10px] text-faint">{feed.role} · {feed.detail}</p>
                  </div>
                </div>
              ))}
            </div>
            <div className="border-t border-line px-5 py-3 text-[10px] leading-relaxed text-faint">
              No mainnet feed is claimed here. Production wiring is a config change and an explicit task, not a demo
              shortcut.
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-line bg-surface/40 p-5">
          <div className="flex items-center gap-2">
            <Database className="size-4 text-muted" />
            <h2 className="text-[12px] font-semibold text-ink">Deployment facts</h2>
          </div>
          <dl className="mt-4 grid gap-x-8 gap-y-3 text-[11px] sm:grid-cols-2 lg:grid-cols-4">
            {[
              ['Network', `Stellar ${manifest.network}`],
              ['Protocol', 'Protocol 30'],
              ['Oracle', short(manifest.contracts.oracle.id)],
              ['Desk', short(manifest.contracts.desk.id)],
              ['Price decimals', String(manifest.feeds.demo.decimals)],
              ['Resolution', `${manifest.feeds.demo.resolution.toLocaleString()} s`],
              ['Max history', '288 points'],
              ['Max NAV age', `${manifest.params.maxNavAgeSecs.toLocaleString()} s`],
            ].map(([k, v]) => (
              <div key={k} className="flex items-baseline justify-between gap-3 border-b border-line/60 pb-2">
                <dt className="text-faint">{k}</dt>
                <dd className="num text-muted">{v}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </AppShell>
  )
}
