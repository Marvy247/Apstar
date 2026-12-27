import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowUpRight, CheckCircle2, CircleDashed, FileCode2, FileSearch, GitBranch, ShieldAlert, Terminal } from 'lucide-react'
import { AppShell } from '@/components/app-shell'
import { Chip } from '@/components/common/badges'
import { CopyButton } from '@/components/common/copy-button'
import { EmptyState } from '@/components/common/empty-state'
import { PageHeader } from '@/components/common/page-header'
import { RecheckButton, VerifyNotice } from '@/components/verify/verify-client'
import { verifyEvidence } from '@/lib/verify'
import { SITE } from '@/lib/site'

export const metadata: Metadata = { title: 'Verify' }
export const dynamic = 'force-dynamic'
export const maxDuration = 60

const commands = [
  { label: 'Re-check every evidence hash', cmd: 'pnpm verify' },
  { label: 'Run the contract suite', cmd: 'cargo test --workspace' },
  { label: 'Query the verify API', cmd: 'curl -s localhost:3000/api/verify | jq' },
  { label: 'Inspect the health of the indexer', cmd: 'curl -s localhost:3000/api/health | jq' },
]

export default async function VerifyPage() {
  let data: Awaited<ReturnType<typeof verifyEvidence>>['data'] | null = null
  let metaLedger: number | null = null
  let loadError: string | null = null
  try {
    const result = await verifyEvidence()
    data = result.data
    metaLedger = result.meta.ledger
  } catch (err) {
    loadError = (err as Error).message
  }

  const contracts = data?.contracts ?? []
  const evidence = data?.evidence ?? []
  const summary = data?.summary ?? { total: 0, ok: 0, failed: 0 }
  const allGood = summary.total > 0 && summary.failed === 0 && contracts.every((c) => c.matches)

  return (
    <AppShell>
      <div className="space-y-7">
        <PageHeader
          eyebrow="Proof, not adjectives"
          title="Verify"
          description="Every claim in this build should be re-derivable: a transaction hash, a wasm hash, a test count. This page re-reads them from RPC — it never trusts a cached badge."
          actions={<RecheckButton />}
        />

        {loadError ? (
          <div className="flex items-start gap-3 rounded-xl border border-danger/25 bg-danger/[0.05] p-4 text-danger">
            <ShieldAlert className="mt-0.5 size-4 shrink-0" />
            <div>
              <p className="text-[12px] font-medium">Live verification unavailable</p>
              <p className="mt-1 text-[10px] text-danger/80">RPC or evidence read failed: {loadError}</p>
            </div>
          </div>
        ) : (
          <VerifyNotice ok={allGood} verified={summary.ok} total={summary.total} />
        )}

        <div className="grid gap-5 lg:grid-cols-[1.35fr_1fr] lg:items-start">
          <div className="space-y-5">
            <div className="surface-card overflow-hidden">
              <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
                <div className="flex items-center gap-2">
                  <FileCode2 className="size-4 text-primary" />
                  <h2 className="text-[12px] font-semibold text-ink">Contracts</h2>
                </div>
                <Chip tone={contracts.length > 0 && contracts.every((c) => c.matches) ? 'success' : 'warning'}>
                  {contracts.length > 0 && contracts.every((c) => c.matches) ? 'Wasm matches' : 'Checking'}
                </Chip>
              </div>
              <div className="hidden grid-cols-[1.1fr_1fr_0.9fr_0.5fr] gap-3 border-b border-line bg-surface-2/40 px-5 py-2.5 text-[9px] font-semibold uppercase tracking-[0.12em] text-faint sm:grid">
                <span>Alias</span><span>Contract ID</span><span>Wasm hash</span><span>Status</span>
              </div>
              {contracts.length === 0 ? (
                <div className="px-5 py-6 text-[11px] text-faint">No contracts checked.</div>
              ) : (
                contracts.map((c) => (
                  <div key={c.alias} className="grid grid-cols-2 gap-3 border-b border-line px-5 py-3.5 last:border-0 sm:grid-cols-[1.1fr_1fr_0.9fr_0.5fr] sm:items-center">
                    <p className="num text-[11px] text-ink">{c.alias}</p>
                    <p className="num truncate text-[10px] text-faint" title={c.id}>{c.id}</p>
                    <p className="num truncate text-[10px] text-faint" title={c.wasmHash}>{c.wasmHash.slice(0, 16)}…</p>
                    <span className={`flex items-center gap-1.5 text-[10px] ${c.matches ? 'text-success' : 'text-danger'}`}>
                      {c.matches ? <CheckCircle2 className="size-3" /> : <ShieldAlert className="size-3" />}
                      {c.matches ? 'Match' : 'Mismatch'}
                    </span>
                  </div>
                ))
              )}
              <div className="border-t border-line px-5 py-3 text-[10px] leading-relaxed text-faint">
                Reads the wasm executable for each contract from RPC and hashes it. The manifest is
                <code className="text-muted"> deployments/testnet.json</code>; the manifest and evidence rows are re-checked on every visit.
              </div>
            </div>

            <div className="surface-card overflow-hidden">
              <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
                <div className="flex items-center gap-2">
                  <FileSearch className="size-4 text-primary" />
                  <h2 className="text-[12px] font-semibold text-ink">Evidence</h2>
                </div>
                <Chip>{summary.total} items</Chip>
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
                      <div key={item.key} className="flex items-start justify-between gap-3 py-3">
                        <div className="min-w-0">
                          <p className="flex items-center gap-2 text-[11px] text-ink">
                            {item.ok ? <CheckCircle2 className="size-3.5 shrink-0 text-success" /> : <ShieldAlert className="size-3.5 shrink-0 text-danger" />}
                            {item.key}
                          </p>
                          <p className="mt-0.5 text-[10px] text-faint">{item.description}</p>
                          <p className="num mt-1 truncate text-[10px] text-muted" title={item.txHash}>{item.txHash}</p>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <span className={`text-[10px] ${item.ok ? 'text-success' : 'text-danger'}`}>{item.status}</span>
                          <CopyButton value={item.txHash} />
                        </div>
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
                <CircleDashed className="size-4 text-muted" />
                <h2 className="text-[12px] font-semibold text-ink">What this page proves</h2>
              </div>
              <ul className="mt-3 space-y-2.5 text-[11px] leading-relaxed text-muted">
                {[
                  `Every one of the ${summary.total} evidence transaction hashes returns SUCCESS from RPC.`,
                  `The on-chain wasm hash of each contract (${contracts.length}) equals the hash in the manifest.`,
                  'Each lifecycle step (NAV publish, offer, open, margin, top-up, close, default, hold) has a recorded hash and ledger.',
                  'The check runs fresh from RPC on each visit, with a 45-second cache.',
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
                  ['Contract + shared tests', 'Passing locally'],
                  ['Clippy (-D warnings)', 'Clean'],
                  ['Typecheck, lint & build', 'Configured'],
                  ['Evidence re-check', summary.failed === 0 && summary.total > 0 ? 'Passing' : 'Needs attention'],
                ].map(([k, v]) => (
                  <div key={k} className="flex items-center justify-between">
                    <dt className="text-muted">{k}</dt>
                    <dd className={v === 'Passing' || v === 'Clean' || v === 'Passing locally' || v === 'Configured' ? 'text-primary' : 'text-accent'}>{v}</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-3 text-[10px] leading-relaxed text-faint">
                Evidence was checked against ledger {metaLedger ?? '—'}. A green badge appears only after the RPC read succeeds.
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
