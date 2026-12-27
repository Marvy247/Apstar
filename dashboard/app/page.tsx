import Link from 'next/link'
import {
  ArrowRight,
  ArrowUpRight,
  Banknote,
  Check,
  CircleDollarSign,
  FileCheck2,
  Landmark,
  LockKeyhole,
  RefreshCcw,
  ShieldCheck,
  Timer,
  X,
  Zap,
} from 'lucide-react'
import { Logo } from '@/components/brand/logo'
import { Amount } from '@/components/common/amount'
import { Chip, DemoBadge } from '@/components/common/badges'
import { Reveal } from '@/components/landing/reveal'
import { RepoTicket } from '@/components/landing/repo-ticket'
import { Button } from '@/components/ui/button'
import { getBook, getNav, getStats } from '@/lib/data'
import { formatBps, formatDuration, formatNav, relativeTime } from '@/lib/format'
import { SITE } from '@/lib/site'

const steps = [
  {
    n: '01',
    title: 'Fund an offer',
    body: 'A lender escrows cash in the desk contract with a fixed rate, haircut, term and expiry. No pool, no curve.',
    icon: Banknote,
  },
  {
    n: '02',
    title: 'Open atomically',
    body: 'The borrower delivers TBILL and receives TUSDC in the same invocation. The issuer’s authorization is read from the token.',
    icon: Zap,
  },
  {
    n: '03',
    title: 'Manage the position',
    body: 'If NAV falls, anyone can trigger a margin call. The borrower tops up; the lender never needs a liquidation bot.',
    icon: ShieldCheck,
  },
  {
    n: '04',
    title: 'Close or roll',
    body: 'Repay principal plus actual/360 interest, return collateral, or extend by mutual signature. Default closes out at NAV.',
    icon: RefreshCcw,
  },
]

const comparison = [
  { label: 'Primitive', pool: 'Pooled, open-ended loan', apstar: 'Bilateral, fixed-term repo' },
  { label: 'Pricing', pool: 'Utilization curve', apstar: 'Fixed rate per trade' },
  { label: 'Price dependency', pool: 'Continuous; freezes on a stale feed', apstar: 'NAV only at open, margin and close-out' },
  { label: 'Exit mechanism', pool: 'Liquidators and discount auctions', apstar: 'Close-out at NAV, excess returned' },
  { label: 'Issuer controls', pool: 'Pool must be allowlisted', apstar: 'Reads SAC authorized() directly' },
  { label: 'Title', pool: 'Pledged inside a pool', apstar: 'Transfers to the desk, returns on repurchase' },
]

export const dynamic = 'force-dynamic'

export default async function LandingPage() {
  const [{ data: offers }, stats, navResult] = await Promise.all([getBook(), getStats(), getNav()])
  const nav = navResult.data
  const top = offers.slice(0, 3)

  return (
    <div className="min-h-dvh bg-canvas">
      <header className="sticky top-0 z-40 border-b border-line/70 bg-canvas/80 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
          <Link href="/" aria-label="Apstar home">
            <Logo size={38} />
          </Link>
          <nav className="hidden items-center gap-7 text-[12px] text-muted md:flex">
            <a href="#problem" className="transition-colors hover:text-ink">Problem</a>
            <a href="#how" className="transition-colors hover:text-ink">How it works</a>
            <a href="#book" className="transition-colors hover:text-ink">Live book</a>
            <a href="#compliance" className="transition-colors hover:text-ink">Compliance</a>
          </nav>
          <div className="flex items-center gap-2">
            <Link href="/verify" className="hidden text-[12px] text-muted transition-colors hover:text-ink sm:block">
              Verify
            </Link>
            <Button asChild size="sm" className="h-9 px-4">
              <Link href="/desk">
                Launch desk <ArrowRight className="size-3.5" />
              </Link>
            </Button>
          </div>
        </div>
      </header>

      <main id="main">
        {/* Hero */}
        <section className="relative overflow-hidden">
          <div className="pointer-events-none absolute inset-0 grid-bg" />
          <div className="pointer-events-none absolute inset-x-0 top-0 h-[520px] halo" />
          <div className="relative mx-auto grid max-w-6xl gap-12 px-5 pb-16 pt-16 md:grid-cols-[1.05fr_0.95fr] md:items-center md:pb-24 md:pt-24">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <Chip tone="primary">
                  <Zap className="size-3" /> Stellar Hacks: Full Orbit
                </Chip>
                <Chip tone="warning">
                  <span className="size-1.5 rounded-full bg-accent" /> Testnet build · live on testnet
                </Chip>
                <DemoBadge />
              </div>
              <h1 className="mt-6 text-[42px] font-semibold leading-[1.02] tracking-[-0.045em] text-ink sm:text-[54px] md:text-[60px]">
                Finance the
                <br />
                <span className="text-gradient">Treasuries</span> you
                <br />
                already hold.
              </h1>
              <p className="mt-6 max-w-lg text-[15px] leading-relaxed text-muted">
                Apstar is a term repo desk for tokenized Treasuries. Borrow stablecoins against the fund shares in your
                wallet, keep the yield, and settle both legs atomically in about five seconds — with collateral that
                still obeys the issuer.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Button asChild size="lg" className="h-11 gap-2 px-5">
                  <Link href="/desk">
                    Open the desk <ArrowRight className="size-4" />
                  </Link>
                </Button>
                <Button asChild variant="outline" size="lg" className="h-11 gap-2 border-line-strong bg-transparent px-5">
                  <Link href="/verify">
                    <FileCheck2 className="size-4" /> Verify on-chain
                  </Link>
                </Button>
              </div>
              <div className="mt-8 flex flex-wrap gap-x-5 gap-y-2 text-[11px] text-faint">
                {['Atomic delivery-versus-payment', 'Issuer-controlled collateral', 'No liquidators', 'SEP-40 NAV'].map((t) => (
                  <span key={t} className="flex items-center gap-1.5">
                    <Check className="size-3 text-success" /> {t}
                  </span>
                ))}
              </div>
            </div>
            <Reveal delay={0.15}>
              <RepoTicket offer={top[0]} nav={nav} />
            </Reveal>
          </div>

          {/* Stats strip */}
          <div className="relative border-y border-line bg-surface/30">
            <div className="mx-auto grid max-w-6xl grid-cols-2 divide-x divide-line md:grid-cols-4">
              {[
                { label: 'Principal outstanding', value: <><Amount value={stats.principalOpen} symbol="TUSDC" /></>, sub: 'across open repos' },
                { label: 'Weighted rate', value: formatBps(stats.weightedRateBps), sub: 'fixed, per trade' },
                { label: 'Open offers', value: String(stats.offersOpen), sub: 'funded and fillable' },
                { label: 'TBILL NAV', value: formatNav(nav.price), sub: `published ${relativeTime(nav.ts)}` },
              ].map((s, i) => (
                <div key={s.label} className={`px-5 py-5 ${i > 1 ? 'border-t border-line md:border-t-0' : ''} ${i % 2 === 1 ? 'border-l-0 md:border-l' : ''}`}>
                  <p className="text-[9px] font-semibold uppercase tracking-[0.16em] text-faint">{s.label}</p>
                  <p className="num mt-2 text-[20px] font-semibold text-ink">{s.value}</p>
                  <p className="mt-1 text-[10px] text-faint">{s.sub}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Problem */}
        <section id="problem" className="mx-auto max-w-6xl px-5 py-20 md:py-28">
          <Reveal>
            <div className="max-w-2xl">
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-primary">The gap</p>
              <h2 className="mt-3 text-[30px] font-semibold leading-tight tracking-[-0.035em] md:text-[40px]">
                The collateral is on-chain. <span className="text-muted">The financing isn’t.</span>
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-muted">
                Stellar holds over six billion dollars of tokenized Treasuries. Almost none of it can be used without
                selling it first — because fund tokens are transfer-restricted, priced once a day, and built for
                redemption, not pools.
              </p>
            </div>
          </Reveal>
          <div className="mt-10 grid gap-4 md:grid-cols-3">
            {[
              {
                icon: RefreshCcw,
                title: 'Redeem',
                body: 'Submit before cut-off, wait T+1, pay a fee, lose the yield, then re-subscribe at an unknown NAV.',
                tag: 'T+1 settlement',
              },
              {
                icon: CircleDollarSign,
                title: 'Pooled lending',
                body: 'Needs 24/7 prices and liquidators. A 24-hour staleness rule freezes the market over a weekend.',
                tag: '0.1% of RWAs used',
              },
              {
                icon: Landmark,
                title: 'Private repo',
                body: 'Broadridge and Kinexys prove the demand — seven and a half trillion dollars a month — behind closed doors.',
                tag: '$7.5T / month',
              },
            ].map((item, i) => (
              <Reveal key={item.title} delay={i * 0.08}>
                <div className="surface-card h-full p-6">
                  <div className="flex items-center justify-between">
                    <span className="flex size-9 items-center justify-center rounded-xl border border-line bg-surface-2 text-muted">
                      <item.icon className="size-4" />
                    </span>
                    <span className="text-[9px] font-semibold uppercase tracking-[0.14em] text-faint">{item.tag}</span>
                  </div>
                  <h3 className="mt-5 text-base font-semibold text-ink">{item.title}</h3>
                  <p className="mt-2 text-[13px] leading-relaxed text-muted">{item.body}</p>
                </div>
              </Reveal>
            ))}
          </div>
          <Reveal delay={0.1}>
            <div className="mt-6 flex flex-col gap-2 rounded-xl border border-primary/20 bg-primary/[0.05] p-4 text-[12px] text-muted sm:flex-row sm:items-center sm:justify-between">
              <span>
                <strong className="font-medium text-ink">Repo is the missing primitive.</strong> Fixed term, fixed rate,
                bilateral, and closed out at NAV.
              </span>
              <Link href="/desk" className="flex items-center gap-1 text-primary hover:underline">
                See it on the desk <ArrowUpRight className="size-3.5" />
              </Link>
            </div>
          </Reveal>
        </section>

        {/* How */}
        <section id="how" className="border-y border-line bg-surface/20">
          <div className="mx-auto max-w-6xl px-5 py-20 md:py-28">
            <Reveal>
              <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
                <div className="max-w-xl">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-primary">The lifecycle</p>
                  <h2 className="mt-3 text-[30px] font-semibold tracking-[-0.035em] md:text-[40px]">Four moves. All on-chain.</h2>
                </div>
                <p className="max-w-sm text-[12px] leading-relaxed text-muted">
                  Every step is a contract call with a transaction hash. The desk holds escrow and title; the issuer
                  keeps control of who may hold the collateral.
                </p>
              </div>
            </Reveal>
            <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {steps.map((step, i) => (
                <Reveal key={step.n} delay={i * 0.06}>
                  <div className="group relative h-full rounded-2xl border border-line bg-canvas p-5 transition-colors hover:border-line-strong">
                    <div className="flex items-center justify-between">
                      <span className="num text-[11px] text-primary">{step.n}</span>
                      <step.icon className="size-4 text-faint transition-colors group-hover:text-primary" />
                    </div>
                    <h3 className="mt-6 text-[15px] font-semibold text-ink">{step.title}</h3>
                    <p className="mt-2 text-[12px] leading-relaxed text-muted">{step.body}</p>
                  </div>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        {/* Comparison */}
        <section className="mx-auto max-w-6xl px-5 py-20 md:py-28">
          <div className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:items-start">
            <Reveal>
              <div className="lg:sticky lg:top-24">
                <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-primary">Why repo</p>
                <h2 className="mt-3 text-[30px] font-semibold tracking-[-0.035em] md:text-[38px]">
                  Built for daily NAV, <span className="text-muted">not 24/7 markets.</span>
                </h2>
                <p className="mt-4 text-sm leading-relaxed text-muted">
                  A repo prices the collateral at the moments that matter — open, margin, roll, close-out — and treats
                  the fund token like a security, not a perpetual AMM asset.
                </p>
                <div className="mt-6 flex flex-wrap gap-2">
                  <Chip tone="info"><Timer className="size-3" /> 5s finality</Chip>
                  <Chip tone="success"><LockKeyhole className="size-3" /> Title transfer</Chip>
                  <Chip><CircleDollarSign className="size-3" /> Actual/360</Chip>
                </div>
              </div>
            </Reveal>
            <Reveal delay={0.1}>
              <div className="overflow-hidden rounded-2xl border border-line">
                <div className="grid grid-cols-[1.1fr_1fr_1fr] border-b border-line bg-surface-2/50 text-[10px] font-semibold uppercase tracking-[0.12em] text-faint">
                  <div className="px-4 py-3">Dimension</div>
                  <div className="border-l border-line px-4 py-3">Pooled lending</div>
                  <div className="border-l border-line bg-primary/[0.06] px-4 py-3 text-primary">Apstar repo</div>
                </div>
                {comparison.map((row, i) => (
                  <div key={row.label} className={`grid grid-cols-[1.1fr_1fr_1fr] text-[12px] ${i % 2 === 1 ? 'bg-surface/40' : ''}`}>
                    <div className="px-4 py-3.5 font-medium text-ink">{row.label}</div>
                    <div className="flex items-start gap-2 border-l border-line px-4 py-3.5 text-muted">
                      <X className="mt-0.5 size-3 shrink-0 text-danger/60" /> {row.pool}
                    </div>
                    <div className="flex items-start gap-2 border-l border-line bg-primary/[0.04] px-4 py-3.5 text-ink">
                      <Check className="mt-0.5 size-3 shrink-0 text-success" /> {row.apstar}
                    </div>
                  </div>
                ))}
              </div>
            </Reveal>
          </div>
        </section>

        {/* Book preview */}
        <section id="book" className="border-y border-line bg-surface/20">
          <div className="mx-auto max-w-6xl px-5 py-20 md:py-24">
            <Reveal>
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-primary">Live book</p>
                  <h2 className="mt-3 text-[28px] font-semibold tracking-[-0.03em] md:text-[36px]">A funded offer book, ready.</h2>
                </div>
                <Link href="/desk" className="flex items-center gap-1 text-[12px] text-primary hover:underline">
                  Open the full desk <ArrowUpRight className="size-3.5" />
                </Link>
              </div>
            </Reveal>
            <Reveal delay={0.08}>
              <div className="mt-8 overflow-hidden rounded-2xl border border-line bg-canvas">
                <div className="hidden grid-cols-[1.4fr_1fr_0.8fr_0.9fr_0.8fr] border-b border-line bg-surface-2/40 px-5 py-3 text-[9px] font-semibold uppercase tracking-[0.14em] text-faint sm:grid">
                  <span>Maker</span><span>Available</span><span>Rate</span><span>Term</span><span>Haircut</span>
                </div>
                {top.map((offer) => (
                  <Link key={offer.id} href={`/desk`} className="grid grid-cols-2 gap-3 border-b border-line px-5 py-4 text-[12px] transition-colors last:border-0 hover:bg-surface-2/40 sm:grid-cols-[1.4fr_1fr_0.8fr_0.9fr_0.8fr] sm:items-center">
                    <div className="flex items-center gap-2">
                      <span className="flex size-7 items-center justify-center rounded-full border border-line bg-surface-2 text-[10px] text-muted">
                        {offer.makerLabel.slice(0, 1)}
                      </span>
                      <div>
                        <p className="font-medium text-ink">{offer.makerLabel}</p>
                        <p className="text-[10px] text-faint">Offer #{offer.id}</p>
                      </div>
                    </div>
                    <span className="num text-right text-ink sm:text-left"><Amount value={offer.remaining} symbol={offer.cashCode} /></span>
                    <span className="num text-primary">{formatBps(offer.rateBps)}</span>
                    <span className="num text-muted">{formatDuration(offer.termSecs)}</span>
                    <span className="num text-muted">{formatBps(offer.haircutBps)}</span>
                  </Link>
                ))}
                {top.length === 0 ? (
                  <div className="border-b border-line px-5 py-8 text-center text-[12px] text-muted">
                    No open offers right now. Post one on the desk, or check the open positions on the blotter.
                  </div>
                ) : null}
                <div className="flex items-center justify-between bg-surface-2/30 px-5 py-3 text-[10px] text-faint">
                  <span>Cash escrowed in the desk contract. Collateral: TBILL.</span>
                  <DemoBadge />
                </div>
              </div>
            </Reveal>
          </div>
        </section>

        {/* Compliance */}
        <section id="compliance" className="mx-auto max-w-6xl px-5 py-20 md:py-28">
          <div className="grid gap-10 lg:grid-cols-2 lg:items-center">
            <Reveal>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-primary">Compliance, read from the token</p>
                <h2 className="mt-3 text-[30px] font-semibold tracking-[-0.035em] md:text-[38px]">
                  The issuer stays in charge.
                </h2>
                <p className="mt-4 text-sm leading-relaxed text-muted">
                  TBILL is a Stellar Asset Contract with <span className="text-ink">AUTH_REQUIRED</span>,{' '}
                  <span className="text-ink">AUTH_REVOCABLE</span> and clawback enabled. The desk never keeps a private
                  allowlist: it asks the token whether each counterparty — and the desk itself — is authorized.
                </p>
                <div className="mt-6 space-y-3">
                  {[
                    ['At open', 'Both parties and the desk are authorized, or the transaction reverts.'],
                    ['At delivery', 'If a recipient was deauthorized, the asset is held — not trapped, not bypassed.'],
                    ['Release', 'Anyone can release a hold once authorization returns, or after the timeout to the fallback.'],
                  ].map(([title, body]) => (
                    <div key={title} className="flex gap-3">
                      <span className="mt-1 flex size-5 items-center justify-center rounded-full border border-success/30 bg-success/10 text-success">
                        <Check className="size-3" />
                      </span>
                      <p className="text-[12px] leading-relaxed text-muted">
                        <span className="font-medium text-ink">{title}.</span> {body}
                      </p>
                    </div>
                  ))}
                </div>
                <Button asChild variant="outline" className="mt-7 h-10 gap-2 border-line-strong bg-transparent">
                  <Link href="/issuer">See the issuer console <ArrowRight className="size-4" /></Link>
                </Button>
              </div>
            </Reveal>
            <Reveal delay={0.12}>
              <div className="surface-card p-6">
                <div className="flex items-center justify-between border-b border-line pb-4">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="size-4 text-primary" />
                    <span className="text-[12px] font-medium text-ink">TBILL issuer controls</span>
                  </div>
                  <Chip tone="success">flags = 11</Chip>
                </div>
                <div className="space-y-3 py-5">
                  {[
                    ['AUTH_REQUIRED', 'Every holder, including the desk, must be authorized'],
                    ['AUTH_REVOCABLE', 'The issuer can revoke authorization at any time'],
                    ['AUTH_CLAWBACK_ENABLED', 'Clawback applies to balances created under the flag'],
                  ].map(([flag, desc]) => (
                    <div key={flag} className="flex items-start justify-between gap-4 rounded-xl border border-line bg-surface-2/40 p-3.5">
                      <div>
                        <p className="num text-[11px] text-ink">{flag}</p>
                        <p className="mt-1 text-[10px] leading-relaxed text-faint">{desc}</p>
                      </div>
                      <span className="mt-1 flex size-4 items-center justify-center rounded-full bg-success/15 text-success">
                        <Check className="size-2.5" />
                      </span>
                    </div>
                  ))}
                </div>
                <div className="rounded-xl border border-accent/20 bg-accent/[0.05] p-3.5 text-[10px] leading-relaxed text-accent/90">
                  The demo uses two issuer accounts: TBILL is restricted, TUSDC is open. Stellar flags are per account,
                  not per asset.
                </div>
              </div>
            </Reveal>
          </div>
        </section>

        {/* Verify */}
        <section className="border-y border-line bg-surface/20">
          <div className="mx-auto max-w-6xl px-5 py-16">
            <div className="grid gap-4 md:grid-cols-3">
              {[
                { icon: FileCheck2, title: 'Evidence, not adjectives', body: 'Every demo action carries a transaction hash, re-read from RPC by the verify page and by pnpm verify.' },
                { icon: ShieldCheck, title: 'Issuer-grade collateral', body: 'Real SAC authorization checks, not a mock allowlist. Deauthorization produces a visible hold.' },
                { icon: LockKeyhole, title: 'No custodial key', body: 'The backend only reads. Issuer, lender and borrower sign with their own wallets.' },
              ].map((item, i) => (
                <Reveal key={item.title} delay={i * 0.07}>
                  <div className="flex gap-3">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-line bg-surface text-primary">
                      <item.icon className="size-4" />
                    </span>
                    <div>
                      <h3 className="text-[13px] font-semibold text-ink">{item.title}</h3>
                      <p className="mt-1 text-[11px] leading-relaxed text-muted">{item.body}</p>
                    </div>
                  </div>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        {/* CTA */}
        <section className="relative overflow-hidden">
          <div className="pointer-events-none absolute inset-0 halo" />
          <div className="relative mx-auto max-w-4xl px-5 py-24 text-center">
            <Reveal>
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-primary">Testnet demo</p>
              <h2 className="mx-auto mt-4 max-w-2xl text-[34px] font-semibold leading-tight tracking-[-0.04em] md:text-[46px]">
                Your T-bills shouldn’t sit idle.
              </h2>
              <p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-muted">
                Post an offer, open a repo, watch the NAV move, and close out — all from the desk. The evidence page
                re-checks every transaction.
              </p>
              <div className="mt-8 flex flex-wrap justify-center gap-3">
                <Button asChild size="lg" className="h-11 px-6">
                  <Link href="/desk">Launch the desk <ArrowRight className="size-4" /></Link>
                </Button>
                <Button asChild variant="outline" size="lg" className="h-11 border-line-strong bg-transparent px-6">
                  <Link href="/blotter">View positions</Link>
                </Button>
              </div>
            </Reveal>
          </div>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-5 py-8 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <Logo size={32} />
            <span className="text-[10px] text-faint">Compliance-aware term repo · Stellar testnet</span>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-[10px] text-faint">
            <Link href="/verify" className="hover:text-muted">Evidence</Link>
            <Link href="/transparency" className="hover:text-muted">Transparency</Link>
            <a href={SITE.repoUrl} target="_blank" rel="noreferrer" className="hover:text-muted">GitHub</a>
            <span>Unaudited · demo instruments</span>
          </div>
        </div>
      </footer>
    </div>
  )
}
