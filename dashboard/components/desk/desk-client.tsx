'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import {
  ArrowRight,
  Calculator,
  ChevronDown,
  Filter,
  Info,
  Landmark,
  Plus,
  ShieldCheck,
  Sparkles,
  Wallet,
} from 'lucide-react'
import { toast } from 'sonner'
import { Amount } from '@/components/common/amount'
import { Chip, DemoBadge } from '@/components/common/badges'
import { PageHeader } from '@/components/common/page-header'
import { Stat } from '@/components/common/stat'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useDataSource } from '@/components/runtime-config'
import { useWallet } from '@/components/wallet/wallet-provider'
import { useDeskAction } from '@/hooks/use-apstar'
import { WalletDialog } from '@/components/wallet/wallet-dialog'
import { accruedInterest, collateralRequired, collateralValue } from '@/lib/math'
import { formatBps, formatDuration, formatNav, formatTimestamp, formatUnits, relativeTime } from '@/lib/format'
import type { NavSnapshot, Offer, Stats } from '@/lib/types'
import { cn } from '@/lib/utils'

type TermFilter = 'all' | 'short' | 'week' | 'long'
type SortKey = 'rate' | 'term' | 'size'

export function DeskClient({ offers, stats, nav, now }: { offers: Offer[]; stats: Stats; nav: NavSnapshot; now: number }) {
  const dataSource = useDataSource()
  const [term, setTerm] = useState<TermFilter>('all')
  const [sort, setSort] = useState<SortKey>('rate')
  const [postOpen, setPostOpen] = useState(false)
  const [selected, setSelected] = useState<Offer | null>(null)

  const filtered = useMemo(() => {
    const list = offers.filter((o) => {
      if (term === 'short') return o.termSecs <= 86_400
      if (term === 'week') return o.termSecs <= 604_800
      if (term === 'long') return o.termSecs > 604_800
      return true
    })
    return list.sort((a, b) => {
      if (sort === 'rate') return b.rateBps - a.rateBps
      if (sort === 'term') return a.termSecs - b.termSecs
      return Number(BigInt(b.remaining) - BigInt(a.remaining))
    })
  }, [offers, term, sort])

  return (
    <div className="space-y-7">
      <PageHeader
        eyebrow="Lender-funded · atomic settlement"
        title="Offer book"
        description="Funded cash offers waiting for a borrower. Rates are fixed at open; collateral is TBILL, checked against the issuer’s SAC authorization."
        actions={
          <>
            <Button variant="outline" className="h-9 gap-2 border-line-strong bg-transparent" asChild>
              <Link href="/blotter">
                My positions <ArrowRight className="size-3.5" />
              </Link>
            </Button>
            <Button className="h-9 gap-2" onClick={() => setPostOpen(true)}>
              <Plus className="size-4" /> Post offer
            </Button>
          </>
        }
      >
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <DemoBadge />
          <span className="text-[10px] text-faint">
            {dataSource === 'chain'
              ? 'Live chain state from the indexer — refresh after a transaction.'
              : 'Fixture data from the protocol spec — not a chain claim.'}
          </span>
        </div>
      </PageHeader>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Principal outstanding" value={<Amount value={stats.principalOpen} symbol="TUSDC" maxFrac={0} />} sub="across open repos" icon={<Landmark className="size-3.5" />} tone="primary" />
        <Stat label="Weighted rate" value={formatBps(stats.weightedRateBps)} sub="fixed · actual/360" icon={<Sparkles className="size-3.5" />} />
        <Stat label="Open offers" value={String(stats.offersOpen)} sub="funded and fillable" icon={<Filter className="size-3.5" />} />
        <Stat label="TBILL NAV" value={formatNav(stats.nav)} sub={`${nav.ageSecs}s old · SEP-40`} icon={<ShieldCheck className="size-3.5" />} tone="warning" />
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex rounded-lg border border-line bg-surface p-0.5">
          {([
            ['all', 'All terms'],
            ['short', '≤ 1 day'],
            ['week', '≤ 7 days'],
            ['long', '> 7 days'],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              onClick={() => setTerm(key)}
              className={cn(
                'rounded-md px-3 py-1.5 text-[11px] font-medium transition-colors',
                term === key ? 'bg-surface-3 text-ink' : 'text-muted hover:text-ink',
              )}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[10px] uppercase tracking-[0.14em] text-faint">Sort</span>
          <div className="relative">
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as SortKey)}
              className="h-8 appearance-none rounded-md border border-line bg-surface pl-3 pr-8 text-[11px] text-ink outline-none focus:border-primary/50"
            >
              <option value="rate">Best rate</option>
              <option value="term">Shortest term</option>
              <option value="size">Largest size</option>
            </select>
            <ChevronDown className="pointer-events-none absolute right-2 top-1/2 size-3.5 -translate-y-1/2 text-faint" />
          </div>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-line bg-surface/40">
        <div className="hidden grid-cols-[1.25fr_0.9fr_0.65fr_0.65fr_0.6fr_0.8fr_0.9fr_auto] gap-3 border-b border-line bg-surface-2/50 px-5 py-3 text-[9px] font-semibold uppercase tracking-[0.13em] text-faint lg:grid">
          <span>Maker</span>
          <span>Available</span>
          <span>Rate</span>
          <span>Term</span>
          <span>Haircut</span>
          <span>NAV</span>
          <span>Expires</span>
          <span className="sr-only">Action</span>
        </div>

        {filtered.map((offer) => (
          <div
            key={offer.id}
            className="group grid grid-cols-2 gap-3 border-b border-line px-4 py-4 transition-colors last:border-0 hover:bg-surface-2/30 lg:grid-cols-[1.25fr_0.9fr_0.65fr_0.65fr_0.6fr_0.8fr_0.9fr_auto] lg:items-center lg:px-5"
          >
            <div className="col-span-2 flex items-center gap-2.5 lg:col-span-1">
              <span className="flex size-8 items-center justify-center rounded-full border border-line bg-surface-2 text-[11px] font-medium text-muted">
                {offer.makerLabel.slice(0, 1)}
              </span>
              <div>
                <p className="text-[12px] font-medium text-ink">{offer.makerLabel}</p>
                <p className="text-[10px] text-faint">Offer #{offer.id} · {relativeTime(offer.postedTs, now)}</p>
              </div>
            </div>
            <div className="text-right lg:text-left">
              <p className="num text-[13px] text-ink"><Amount value={offer.remaining} symbol={offer.cashCode} /></p>
              <p className="text-[10px] text-faint">min {offer.minFill === '0' ? 'none' : formatUnits(offer.minFill, 7, { maxFrac: 0 })}</p>
            </div>
            <div className="text-right lg:text-left">
              <p className="num text-[13px] font-medium text-primary">{formatBps(offer.rateBps)}</p>
              <p className="text-[10px] text-faint">fixed</p>
            </div>
            <p className="num text-right text-[12px] text-muted lg:text-left">{formatDuration(offer.termSecs)}</p>
            <p className="num text-right text-[12px] text-muted lg:text-left">{formatBps(offer.haircutBps)}</p>
            <p className="num text-right text-[12px] text-muted lg:text-left">{formatNav(nav.price)}</p>
            <p className="text-right text-[11px] text-faint lg:text-left">{formatTimestamp(offer.expiryTs, { hour: undefined, minute: undefined })}</p>
            <div className="col-span-2 flex justify-end lg:col-span-1">
              <Button size="sm" className="h-8 px-3 text-[11px]" onClick={() => setSelected(offer)}>
                Open repo <ArrowRight className="size-3" />
              </Button>
            </div>
          </div>
        ))}

        {filtered.length === 0 ? (
          <div className="px-6 py-14 text-center text-[12px] text-muted">No offers match this term filter.</div>
        ) : null}
      </div>

      <div className="grid gap-3 md:grid-cols-3">
        {[
          { label: 'Desk fee', value: '10% of interest', note: 'charged on accrued interest, not principal' },
          { label: 'Maintenance', value: '1.00% coverage', note: 'margin call at 101% of debt' },
          { label: 'NAV guard', value: '36h staleness', note: 'open, margin and close-out fail closed' },
        ].map((p) => (
          <div key={p.label} className="rounded-xl border border-line bg-surface/40 p-4">
            <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-faint">{p.label}</p>
            <p className="mt-1.5 text-[13px] font-medium text-ink">{p.value}</p>
            <p className="mt-1 text-[10px] text-faint">{p.note}</p>
          </div>
        ))}
      </div>

      <PostOfferDialog open={postOpen} onOpenChange={setPostOpen} />
      <OpenRepoDialog offer={selected} nav={nav} onClose={() => setSelected(null)} />
    </div>
  )
}

function PostOfferDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const { status, mode } = useWallet()
  const connected = status === 'connected'
  const [principal, setPrincipal] = useState('100000')
  const [rate, setRate] = useState('5.25')
  const [term, setTerm] = useState('604800')
  const [haircut, setHaircut] = useState('2')
  const [minFill, setMinFill] = useState('1000')
  const deskAction = useDeskAction()

  const principalUnits = BigInt(Math.round(Number(principal || 0) * 1e7))
  const valid = principalUnits >= 100_000_000n && Number(rate) > 0 && Number(rate) <= 100 && Number(haircut) >= 0 && Number(haircut) <= 20

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg border-line-strong bg-surface p-0">
        <DialogHeader className="border-b border-line px-6 pb-4 pt-6">
          <DialogTitle className="text-base">Post a cash offer</DialogTitle>
          <DialogDescription className="text-xs text-muted">
            Your cash is escrowed in the desk contract. You can cancel and withdraw any unfilled amount at any time.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 px-6 py-5 sm:grid-cols-2">
          <Field label="Principal (TUSDC)" value={principal} onChange={setPrincipal} />
          <Field label="Fixed rate (% APR)" value={rate} onChange={setRate} />
          <div>
            <Label className="text-[10px] uppercase tracking-[0.12em] text-faint">Term</Label>
            <select value={term} onChange={(e) => setTerm(e.target.value)} className="mt-1.5 h-9 w-full rounded-md border border-input bg-surface-2 px-3 text-sm text-ink outline-none focus:border-primary/60">
              <option value="3600">1 hour</option>
              <option value="86400">1 day</option>
              <option value="259200">3 days</option>
              <option value="604800">7 days</option>
              <option value="1209600">14 days</option>
              <option value="2592000">30 days</option>
            </select>
          </div>
          <Field label="Haircut (%)" value={haircut} onChange={setHaircut} />
          <Field label="Minimum fill (TUSDC)" value={minFill} onChange={setMinFill} />
          <div className="rounded-lg border border-line bg-surface-2/50 p-3 text-[10px] leading-relaxed text-faint sm:col-span-2">
            <Info className="mr-1 inline size-3" />
            Offer escrows <span className="num text-muted">{formatUnits(principalUnits)} TUSDC</span> when you sign. Collateral is TBILL,
            authorized by the issuer at open.
          </div>
        </div>
        <DialogFooter className="border-t border-line px-6 py-4">
          <Button variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button>
          {!connected ? (
            <WalletDialog>
              <Button className="gap-2"><Wallet className="size-4" /> Connect to post</Button>
            </WalletDialog>
          ) : (
            <Button
              disabled={!valid}
              onClick={() => {
                onOpenChange(false)
                if (mode === 'demo') {
                  toast.success('Demo: offer prepared', { description: 'Demo session: nothing is signed or sent.' })
                  return
                }
                const termSecs = Number(term)
                const expiryTs = Math.floor(Date.now() / 1000) + termSecs + 86_400
                deskAction.mutate({
                  action: {
                    kind: 'postOffer',
                    principalMax: principalUnits,
                    minFill: BigInt(Math.round(Number(minFill || 0) * 1e7)),
                    rateBps: Math.round(Number(rate) * 100),
                    haircutBps: Math.round(Number(haircut) * 100),
                    termSecs,
                    expiryTs,
                  },
                  label: 'Post offer',
                })
              }}
            >
              Review & sign <ArrowRight className="size-4" />
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function OpenRepoDialog({ offer, nav, onClose }: { offer: Offer | null; nav: NavSnapshot; onClose: () => void }) {
  const { status, mode } = useWallet()
  const [principal, setPrincipal] = useState('')
  const connected = status === 'connected'
  const deskAction = useDeskAction()

  const max = offer ? Number(formatUnits(offer.remaining, 7, { maxFrac: 0 }).replace(/,/g, '')) : 0
  const amount = Number(principal || max)
  const units = BigInt(Math.round(amount * 1e7))
  const navPrice = BigInt(nav.price)
  const collateral = offer ? collateralRequired(units, offer.haircutBps, navPrice) : 0n
  const value = offer ? collateralValue(collateral, navPrice) : 0n
  const interest = offer ? accruedInterest(units, offer.rateBps, BigInt(offer.termSecs)) : 0n
  const fee = (interest * 1000n) / 10_000n
  const valid = !!offer && units > 0n && units <= BigInt(offer.remaining) && units >= BigInt(offer.minFill)

  return (
    <Dialog open={!!offer} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-lg border-line-strong bg-surface p-0">
        <DialogHeader className="border-b border-line px-6 pb-4 pt-6">
          <DialogTitle className="flex items-center gap-2 text-base">
            <Calculator className="size-4 text-primary" /> Open a repo
          </DialogTitle>
          <DialogDescription className="text-xs text-muted">
            {offer ? `${offer.makerLabel} · offer #${offer.id} · ${formatBps(offer.rateBps)} · ${formatDuration(offer.termSecs)}` : ''}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 px-6 py-5">
          <div>
            <Label className="text-[10px] uppercase tracking-[0.12em] text-faint">Principal (TUSDC)</Label>
            <Input
              value={principal}
              onChange={(e) => setPrincipal(e.target.value.replace(/[^0-9.]/g, ''))}
              placeholder={offer ? formatUnits(offer.remaining, 7, { maxFrac: 0 }).replace(/,/g, '') : '0'}
              className="num mt-1.5 h-11 border-line bg-surface-2 text-lg"
            />
            <div className="mt-1.5 flex justify-between text-[10px] text-faint">
              <span>Min fill {offer ? formatUnits(offer.minFill, 7, { maxFrac: 0 }) : '—'} TUSDC</span>
              <button className="text-primary hover:underline" onClick={() => setPrincipal(offer ? formatUnits(offer.remaining, 7, { maxFrac: 0 }).replace(/,/g, '') : '0')}>
                Use max
              </button>
            </div>
          </div>

          <div className="space-y-2 rounded-xl border border-line bg-surface-2/40 p-4">
            <Row label="Collateral required" value={<><Amount value={collateral} symbol="TBILL" /><span className="ml-1 text-faint">≈</span></>} />
            <Row label={`Collateral value (NAV ${formatNav(nav.price)})`} value={<Amount value={value} symbol="TUSDC" />} />
            <Row label="Interest at maturity" value={<Amount value={interest} symbol="TUSDC" />} />
            <Row label="Desk fee (10% of interest)" value={<Amount value={fee} symbol="TUSDC" />} muted />
            <div className="my-1 h-px bg-line" />
            <Row label="Total repayment" value={<Amount value={units + interest} symbol="TUSDC" />} strong />
          </div>

          <div className="flex items-start gap-2 rounded-lg border border-accent/20 bg-accent/[0.05] p-3 text-[10px] leading-relaxed text-accent/90">
            <ShieldCheck className="mt-0.5 size-3.5 shrink-0" />
            Estimated with the same integer math as the contract. The contract recomputes at open and is authoritative.
          </div>

          {nav.stale ? (
            <p className="rounded-lg border border-danger/25 bg-danger/[0.06] p-3 text-[10px] text-danger">
              NAV is stale. The issuer must publish a fresh NAV before this repo can open.
            </p>
          ) : null}
        </div>

        <DialogFooter className="border-t border-line px-6 py-4">
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          {!connected ? (
            <WalletDialog>
              <Button className="gap-2"><Wallet className="size-4" /> Connect to open</Button>
            </WalletDialog>
          ) : (
            <Button
              disabled={!valid}
              onClick={() => {
                onClose()
                if (mode === 'demo') {
                  toast.success('Demo: open prepared', { description: 'Demo session: nothing is signed or sent.' })
                  return
                }
                if (!offer) return
                deskAction.mutate({
                  action: { kind: 'open', offerId: BigInt(offer.id), principal: units },
                  label: 'Open repo',
                })
              }}
            >
              Simulate & sign <ArrowRight className="size-4" />
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function Field({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div>
      <Label className="text-[10px] uppercase tracking-[0.12em] text-faint">{label}</Label>
      <Input value={value} onChange={(e) => onChange(e.target.value.replace(/[^0-9.]/g, ''))} className="num mt-1.5 h-9 border-line bg-surface-2" />
    </div>
  )
}

function Row({ label, value, muted, strong }: { label: string; value: React.ReactNode; muted?: boolean; strong?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-4 text-[11px]">
      <span className={muted ? 'text-faint' : 'text-muted'}>{label}</span>
      <span className={cn('num text-right', strong ? 'text-[13px] font-semibold text-ink' : muted ? 'text-faint' : 'text-ink')}>{value}</span>
    </div>
  )
}
