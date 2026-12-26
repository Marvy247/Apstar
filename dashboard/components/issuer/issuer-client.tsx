'use client'

import { useState } from 'react'
import { BadgeCheck, Building2, Check, CircleSlash, Coins, Gavel, KeyRound, LockKeyhole, PencilLine, ShieldCheck, Stamp, Unlock } from 'lucide-react'
import { toast } from 'sonner'
import { Amount } from '@/components/common/amount'
import { Chip, DemoBadge } from '@/components/common/badges'
import { PageHeader } from '@/components/common/page-header'
import { Stat } from '@/components/common/stat'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { formatAddress, formatNav, formatTimestamp, relativeTime } from '@/lib/format'

type Authorized = {
  label: string
  address: string
  type: 'Account' | 'Contract'
  authorized: boolean
  balance: string
}

type IssuerData = {
  asset: string
  issuer: string
  cashIssuer: string
  flags: { authRequired: boolean; authRevocable: boolean; authClawbackEnabled: boolean; authImmutable: boolean }
  flagValue: number
  supply: string
  deskBalance: string
  nav: string
  navTs: number
  authorized: Authorized[]
  holds: { index: number; amount: string; beneficiaryLabel: string; tradeId: number; reason: string }[]
}

export function IssuerClient({ data }: { data: IssuerData }) {
  const [rows, setRows] = useState(data.authorized)
  const [price, setPrice] = useState('0.9700')

  function toggle(address: string) {
    setRows((prev) => prev.map((r) => (r.address === address ? { ...r, authorized: !r.authorized } : r)))
    const row = rows.find((r) => r.address === address)
    toast.success(row?.authorized ? 'Deauthorization prepared' : 'Authorization prepared', {
      description: `${row?.label}: the SAC flag changes, not the desk. ${
        row?.type === 'Contract' ? 'Contract addresses use set_authorized.' : 'Accounts use trustline flags.'
      }`,
    })
  }

  return (
    <div className="space-y-7">
      <PageHeader
        eyebrow="Transfer agent · TBILL"
        title="Issuer console"
        description="The issuer keeps the controls. This console demonstrates them — it does not replace them. Every check the desk makes is a read of the Stellar Asset Contract."
        actions={<DemoBadge />}
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Flags" value="11" sub="required · revocable · clawback" icon={<Stamp className="size-3.5" />} tone="primary" />
        <Stat label="TBILL supply" value={<Amount value={data.supply} symbol="TBILL" maxFrac={0} />} sub="demo instrument" icon={<Coins className="size-3.5" />} />
        <Stat label="Authorized" value={`${rows.filter((r) => r.authorized).length}/${rows.length}`} sub="accounts + desk" icon={<BadgeCheck className="size-3.5" />} />
        <Stat label="Published NAV" value={formatNav(data.nav)} sub={relativeTime(data.navTs)} icon={<ShieldCheck className="size-3.5" />} tone="warning" />
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.5fr_1fr] lg:items-start">
        <div className="space-y-5">
          <div className="surface-card overflow-hidden">
            <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
              <div className="flex items-center gap-2">
                <KeyRound className="size-4 text-primary" />
                <h2 className="text-[12px] font-semibold text-ink">Counterparty authorization</h2>
              </div>
              <Chip tone="success">{rows.filter((r) => r.authorized).length} active</Chip>
            </div>
            <div className="hidden grid-cols-[1.2fr_1fr_0.7fr_0.6fr_0.9fr] gap-3 border-b border-line bg-surface-2/40 px-5 py-2.5 text-[9px] font-semibold uppercase tracking-[0.12em] text-faint sm:grid">
              <span>Party</span><span>Address</span><span>Type</span><span>Balance</span><span>Status</span>
            </div>
            {rows.map((row) => (
              <div key={row.address} className="grid grid-cols-2 gap-3 border-b border-line px-5 py-3.5 last:border-0 sm:grid-cols-[1.2fr_1fr_0.7fr_0.6fr_0.9fr] sm:items-center">
                <div>
                  <p className="text-[12px] font-medium text-ink">{row.label}</p>
                  <p className="text-[10px] text-faint sm:hidden">{row.type}</p>
                </div>
                <p className="num text-[10px] text-muted">{formatAddress(row.address, 6)}</p>
                <p className="hidden text-[10px] text-faint sm:block">{row.type}</p>
                <p className="num text-right text-[11px] text-muted sm:text-left">{row.balance === '0' ? '—' : <Amount value={row.balance} symbol="TBILL" maxFrac={0} />}</p>
                <div className="flex justify-end sm:justify-start">
                  <button
                    onClick={() => toggle(row.address)}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-medium transition-colors ${
                      row.authorized
                        ? 'border-success/25 bg-success/10 text-success hover:bg-success/15'
                        : 'border-danger/25 bg-danger/10 text-danger hover:bg-danger/15'
                    }`}
                  >
                    {row.authorized ? <Check className="size-3" /> : <CircleSlash className="size-3" />}
                    {row.authorized ? 'Authorized' : 'Revoked'}
                  </button>
                </div>
              </div>
            ))}
            <div className="flex items-start gap-2 border-t border-line bg-surface-2/30 px-5 py-3 text-[10px] leading-relaxed text-faint">
              <LockKeyhole className="mt-0.5 size-3 shrink-0" />
              Revoking a party does not move their assets. The next delivery to them becomes a hold, releasable when
              authorization returns.
            </div>
          </div>

          <div className="surface-card p-5">
            <div className="flex items-center gap-2">
              <PencilLine className="size-4 text-primary" />
              <h2 className="text-[12px] font-semibold text-ink">Publish NAV</h2>
            </div>
            <p className="mt-1.5 text-[10px] leading-relaxed text-muted">
              SEP-40 price for <span className="num text-ink">{`{ other: "TBILL" }`}</span> with 14 decimals. The desk rejects a
              price older than 36 hours at open, margin and close-out.
            </p>
            <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
              <div className="flex-1">
                <Label className="text-[10px] uppercase tracking-[0.12em] text-faint">New price (USD)</Label>
                <Input value={price} onChange={(e) => setPrice(e.target.value.replace(/[^0-9.]/g, ''))} className="num mt-1.5 h-10 border-line bg-surface-2" />
              </div>
              <Button
                className="h-10 gap-2"
                onClick={() =>
                  toast.success('Demo: NAV publish prepared', {
                    description: `set_price({ other: "TBILL" }, ${Math.round(Number(price) * 1e14)}) — the desk will read it on the next call.`,
                  })
                }
              >
                <Stamp className="size-4" /> Publish
              </Button>
            </div>
            <p className="mt-3 text-[10px] text-faint">Last publish {formatTimestamp(data.navTs)} · admin {formatAddress(data.issuer, 5)}</p>
          </div>
        </div>

        <div className="space-y-4">
          <div className="surface-card overflow-hidden">
            <div className="border-b border-line px-5 py-3.5">
              <h2 className="text-[12px] font-semibold text-ink">Issuer controls</h2>
            </div>
            <div className="space-y-2.5 p-4">
              {[
                ['AUTH_REQUIRED', data.flags.authRequired, 'Holders must be authorized before receiving TBILL'],
                ['AUTH_REVOCABLE', data.flags.authRevocable, 'Authorization can be revoked at any time'],
                ['AUTH_CLAWBACK_ENABLED', data.flags.authClawbackEnabled, 'Clawback applies to balances created under the flag'],
                ['AUTH_IMMUTABLE', data.flags.authImmutable, 'Flags can never be changed (must stay false)'],
              ].map(([name, enabled, desc]) => (
                <div key={String(name)} className="rounded-lg border border-line bg-surface-2/40 p-3">
                  <div className="flex items-center justify-between">
                    <span className="num text-[10px] text-ink">{name}</span>
                    <span className={`size-1.5 rounded-full ${enabled ? 'bg-success' : 'bg-faint'}`} />
                  </div>
                  <p className="mt-1 text-[9px] leading-relaxed text-faint">{desc}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="surface-card overflow-hidden">
            <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
              <h2 className="text-[12px] font-semibold text-ink">Holds</h2>
              <Chip tone="warning">{data.holds.length}</Chip>
            </div>
            {data.holds.length === 0 ? (
              <p className="px-5 py-6 text-[11px] text-faint">No pending deliveries.</p>
            ) : (
              <div className="divide-y divide-line">
                {data.holds.map((hold) => (
                  <div key={`${hold.tradeId}-${hold.index}`} className="flex items-start justify-between gap-3 px-5 py-3.5">
                    <div>
                      <p className="text-[11px] text-ink">Repo #{hold.tradeId} → {hold.beneficiaryLabel}</p>
                      <p className="mt-0.5 text-[9px] text-faint">{hold.reason}</p>
                    </div>
                    <p className="num text-[11px] text-muted"><Amount value={hold.amount} symbol="TBILL" /></p>
                  </div>
                ))}
              </div>
            )}
            <div className="border-t border-line px-5 py-3">
              <Button
                variant="outline"
                size="sm"
                className="h-8 w-full gap-2 border-line-strong bg-transparent text-[11px]"
                onClick={() => toast.success('Demo: release prepared', { description: 'Release is permissionless once authorization returns.' })}
              >
                <Unlock className="size-3.5" /> Release all authorized holds
              </Button>
            </div>
          </div>

          <div className="rounded-xl border border-line bg-surface/40 p-4">
            <div className="flex items-center gap-2">
              <Gavel className="size-4 text-muted" />
              <p className="text-[11px] font-medium text-ink">What the issuer cannot do</p>
            </div>
            <ul className="mt-2 space-y-1.5 text-[10px] leading-relaxed text-muted">
              <li>Change trade terms, seize escrow, or force a transfer.</li>
              <li>Bypass the hold: the desk only reads authorization.</li>
              <li>Mint into a non-authorized account.</li>
            </ul>
          </div>

          <div className="flex items-start gap-2 rounded-xl border border-accent/20 bg-accent/[0.04] p-3 text-[10px] leading-relaxed text-accent/90">
            <Building2 className="mt-0.5 size-3.5 shrink-0" />
            TUSDC is issued by a separate, flag-free cash issuer account. Stellar flags apply per account, not per asset.
          </div>
        </div>
      </div>
    </div>
  )
}
