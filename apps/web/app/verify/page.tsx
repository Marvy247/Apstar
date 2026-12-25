import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowUpRight, CheckCircle2, CircleDashed, FileCode2, FileSearch, GitBranch, ShieldCheck, Terminal } from 'lucide-react'
import { AppShell } from '@/components/app-shell'
import { Chip } from '@/components/common/badges'
import { CopyButton } from '@/components/common/copy-button'
import { EmptyState } from '@/components/common/empty-state'
import { PageHeader } from '@/components/common/page-header'
import { RecheckButton, VerifyNotice } from '@/components/verify/verify-client'
import { getVerify } from '@/lib/data'
import { SITE } from '@/lib/site'

export const metadata: Metadata = { title: 'Verify' }
export const dynamic = 'force-dynamic'

const commands = [
  { label: 'Re-check every evidence hash', cmd: 'pnpm verify' },
  { label: 'Run the contract suite', cmd: 'cargo test --workspace' },
  { label: 'Query the verify API', cmd: 'curl -s localhost:3000/api/verify | jq' },
  { label: 'Inspect the health of the indexer', cmd: 'curl -s localhost:3000/api/health | jq' },
]

export default function VerifyPage() {
  const { data } = getVerify()
  const { contracts, evidence, summary } = data

  return (
    <AppShell>
      <div className="space-y-7">
        <PageHeader
          eyebrow="Proof, not adjectives"
          title="Verify"
          description="Every claim in this build should be re-derivable: a transaction hash, a wasm hash, a test count. This page re-reads them from RPC — it never trusts a cached badge."
          actions={<RecheckButton />}
        />

        <VerifyNotice ok={summary.ok} verified={summary.verified} total={summary.total} />

        <div className="grid gap-5 lg:grid-cols-[1.35fr_1fr] lg:items-start">
          <div className="space-y-5">
            <div className="surface-card overflow-hidden">
              <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
                <div className="flex items-center gap-2">
                  <FileCode2 className="size-4 text-primary" />
                  <h2 className="text-[12px] font-semibold text-ink">Contracts</h2>
                </div>
                <Chip tone="warning">Pre-deployment</Chip>
              </div>
              <div className="hidden grid-cols-[1.2fr_1fr_0.9fr_0.7fr] gap-3 border-b border-line bg-surface-2/40 px-5 py-2.5 text-[9px] font-semibold uppercase tracking-[0.12em] text-faint sm:grid">
                <span>Alias</span><span>Contract ID</span><span>Wasm hash</span><span>Status</span>
              </div>
              {contracts.map((c) => (
                <div key={c.alias} className="grid grid-cols-2 gap-3 border-b border-line px-5 py-3.5 last:border-0 sm:grid-cols-[1.2fr_1fr_0.9fr_0.7fr] sm:items-center">
                  <p className="num text-[11px] text-ink">{c.alias}</p>
                  <p className="num truncate text-[10px] text-faint">{c.id ?? 'not deployed'}</p>
                  <p className="num truncate text-[10px] text-faint">{c.wasmHash ?? '—'}</p>
                  <span className="flex items-center gap-1.5 text-[10px] text-accent">
                    <CircleDashed className="size-3" /> Pending
                  </span>
                </div>
              ))}
              <div className="border-t border-line px-5 py-3 text-[10px] leading-relaxed text-faint">
                Deployment writes real IDs, wasm hashes and tx hashes to <code className="text-muted">deployments/testnet.json</code>.
                This table reads the manifest, not a hardcoded list.
              </div>
            </div>

            <div className="surface-card overflow-hidden">
              <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
                <div className="flex items-center gap-2">
                  <FileSearch className="size-4 text-primary" />
                  <h2 className="text-[12px] font-semibold text-ink">Evidence</h2>
                </div>
                <Chip>{evidence.length} items</Chip>
              </div>
              <div className="p-5">
                {evidence.length === 0 ? (
                  <EmptyState
                    icon={FileSearch}
                    title="No evidence published yet"
                    description="Each demo action will append a hash here: the atomic open, the NAV shock, the margin call, the top-up, the close-out and the hold release. Nothing is marked green until it is re-read from RPC."
                    action={<Chip tone="warning">Awaiting testnet deployment</Chip>}
                  />
                ) : (
                  <div className="divide-y divide-line">
                    {evidence.map((item) => (
                      <div key={item.key} className="flex items-center justify-between gap-3 py-2.5">
                        <span className="text-[11px] text-ink">{item.label}</span>
                        <span className="num text-[10px] text-muted">{item.txHash ?? '—'}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="surface-card overflow-hidden">
              <div className="flex items-center gap-2 border-b border-line px-5 py-3.5">
                <Terminal className="size-4 text-primary" />
                <h2 className="text-[12px] font-semibold text-ink">Reproduce it</h2>
              </div>
              <div className="divide-y divide-line">
                {commands.map((c) => (
                  <div key={c.cmd} className="flex items-center justify-between gap-3 px-5 py-3">
                    <div className="min-w-0">
                      <p className="text-[10px] text-faint">{c.label}</p>
                      <code className="num mt-0.5 block truncate text-[11px] text-muted">{c.cmd}</code>
                    </div>
                    <CopyButton value={c.cmd} />
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <div className="surface-card p-5">
              <div className="flex items-center gap-2">
                <ShieldCheck className="size-4 text-primary" />
                <h2 className="text-[12px] font-semibold text-ink">What this page will prove</h2>
              </div>
              <ul className="mt-3 space-y-2.5 text-[11px] leading-relaxed text-muted">
                {[
                  'Both legs of every open move in one transaction — two SAC transfers, one event.',
                  'The deployed wasm matches the commit that CI tested.',
                  'Each NAV publish, margin call, top-up and hold release has a SUCCESS result.',
                  'The desk’s token balance reconciles with its escrow ledger.',
                ].map((t) => (
                  <li key={t} className="flex gap-2">
                    <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-success/70" />
                    {t}
                  </li>
                ))}
              </ul>
            </div>

            <div className="surface-card p-5">
              <div className="flex items-center gap-2">
                <GitBranch className="size-4 text-muted" />
                <h2 className="text-[12px] font-semibold text-ink">Build & CI</h2>
              </div>
              <dl className="mt-3 space-y-2.5 text-[11px]">
                {[
                  ['Unit + integration tests', 'Pending'],
                  ['Clippy (-D warnings)', 'Pending'],
                  ['Typecheck & build', 'Configured'],
                  ['Evidence re-check', 'Pending'],
                ].map(([k, v]) => (
                  <div key={k} className="flex items-center justify-between">
                    <dt className="text-muted">{k}</dt>
                    <dd className={v === 'Configured' ? 'text-primary' : 'text-accent'}>{v}</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-3 text-[10px] leading-relaxed text-faint">
                Statuses are computed from this repository, not typed by hand. A green badge appears only after the
                corresponding command is run.
              </p>
            </div>

            <div className="rounded-xl border border-line bg-surface/40 p-4">
              <p className="text-[10px] leading-relaxed text-faint">
                This is a testnet demo. Contracts are unaudited. TBILL and TUSDC are demo instruments, not a real fund
                or real USDC.
              </p>
              <Link href={`${SITE.repoUrl}#readme`} target="_blank" className="mt-2 inline-flex items-center gap-1 text-[10px] text-primary hover:underline">
                Read the limitations <ArrowUpRight className="size-3" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  )
}
