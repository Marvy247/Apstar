import Link from "next/link";
import { Badge, Card, PageTitle, SectionTitle, Stat } from "@/components/ui";
import { getCategoryStats, getIdeas, getOverview } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function OverviewPage() {
  const [overview, stats, ideas] = await Promise.all([getOverview(), getCategoryStats(), getIdeas()]);
  const top3 = ideas.slice(0, 3);
  const maxTotal = Math.max(...stats.map((s) => s.total), 1);

  return (
    <div className="space-y-10">
      <PageTitle
        title="Executive summary"
        subtitle="Stellar Hacks: Full Orbit (DoraHacks) · 1,079 builds / 1,975 hackers at last snapshot · $10,000 in XLM across 10 places · Rubric: Working product 30 · Innovation 25 · Market fit 25 · Code quality 20. Judges build and run submissions and verify on-chain references."
      />

      <div className="grid grid-cols-2 gap-4 md:grid-cols-5">
        <Stat label="Projects inspected" value={overview.submissions} hint={`${overview.hackathonSubmissions} hackathon repos + incumbents`} />
        <Stat label="Concepts scored" value={overview.ideas} hint="judge-style 100-point matrix" />
        <Stat label="Plan tasks" value={`${overview.tasks.done}/${overview.tasks.total}`} hint={`${overview.tasks.hours}h scheduled`} />
        <Stat label="Sources" value={overview.sources} hint="official docs prioritized" />
        <Stat label="Build window" value="~4.5 days" hint="Dec 25 → Dec 29 20:00 UTC" />
      </div>

      <Card className="border-amber-500/40 bg-gradient-to-br from-amber-500/10 via-slate-900/60 to-slate-900/60">
        <div className="flex flex-wrap items-center gap-3">
          <Badge tone="amber">WINNER</Badge>
          <h2 className="text-2xl font-bold text-white">Apogee Repo</h2>
          <span className="text-slate-400">— term repo for tokenized Treasuries on Stellar</span>
        </div>
        <p className="mt-3 max-w-4xl text-slate-200">
          Stellar now carries <strong>$6B+ of tokenized Treasuries and funds</strong> (12.7% global share, #4 chain) but only
          ~0.1% is put to work. The SDF&apos;s own Dec 21 year-in-review names the next step: assets{" "}
          <em>&quot;posted as collateral, financed in repo, or spent in a payment.&quot;</em> Four hackathon teams
          attack collateral with pooled, liquidation-based lending (Haircut, Beacon, Mercury, Navline). Nobody has built
          <strong> repo</strong> — the fixed-term, bilateral, title-transfer financing that institutions actually use
          ($7.5T/month on Broadridge DLR alone, all on private ledgers). Apogee brings it to a public chain, and it
          genuinely needs Stellar: the Stellar Asset Contract applies issuer controls (AUTH_REQUIRED / REVOCABLE /
          CLAWBACK) to contract balances, so regulated fund tokens can be financed without a bespoke permission layer.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          {["Soroban", "SAC issuer controls", "SEP-40 NAV oracles", "Atomic DvP", "Margin calls", "Events indexer", "Wallets Kit"].map((t) => (
            <Badge key={t} tone="blue">{t}</Badge>
          ))}
        </div>
        <div className="mt-5 flex flex-wrap gap-3">
          <Link href="/winner" className="rounded-md bg-amber-400 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-amber-300">
            Read the MVP specification →
          </Link>
          <Link href="/plan" className="rounded-md border border-slate-700 px-4 py-2 text-sm text-slate-200 hover:bg-slate-800">
            Open the execution plan
          </Link>
        </div>
      </Card>

      <section>
        <SectionTitle>How the decision was made</SectionTitle>
        <div className="grid gap-4 md:grid-cols-3">
          <Card>
            <h3 className="font-semibold text-white">1 · Ecosystem research</h3>
            <p className="mt-2 text-sm text-slate-300">
              Verified what is mainnet vs testnet vs preview across Protocols 25–30, Smart Account Kit, x402/MPP,
              confidential tokens, ZK verifiers, CCTP/Axelar/LayerZero, RWA issuers and SEP-40 oracles.
            </p>
            <Link href="/ecosystem" className="mt-3 inline-block text-sm text-amber-300 hover:underline">Ecosystem matrix →</Link>
          </Card>
          <Card>
            <h3 className="font-semibold text-white">2 · Competition</h3>
            <p className="mt-2 text-sm text-slate-300">
              DoraHacks blocks automated fetching, so submissions were inspected through their public GitHub repos
              (README, contracts, tests, deployments). Saturated: agent spend vaults, escrows, subscriptions, x402 demos.
            </p>
            <Link href="/competition" className="mt-3 inline-block text-sm text-amber-300 hover:underline">Competitive database →</Link>
          </Card>
          <Card>
            <h3 className="font-semibold text-white">3 · Score like a judge</h3>
            <p className="mt-2 text-sm text-slate-300">
              15 concepts scored on feasibility 20 · innovation 25 · market 20 · Stellar integration 15 · tech
              differentiation 10 · demo 5 · code 5. Clones and preview-dependent ideas were rejected.
            </p>
            <Link href="/ideas" className="mt-3 inline-block text-sm text-amber-300 hover:underline">Scoring matrix →</Link>
          </Card>
        </div>
      </section>

      <section className="grid gap-6 lg:grid-cols-2">
        <div>
          <SectionTitle>Saturation by category (inspected set)</SectionTitle>
          <Card>
            <ul className="space-y-2">
              {stats.map((s) => (
                <li key={s.category} className="text-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-200">{s.category}</span>
                    <span className="text-xs text-slate-400">
                      {s.hackathon} hackathon · {s.ecosystem} incumbents · {s.adjacent} adjacent
                    </span>
                  </div>
                  <div className="mt-1 h-2 w-full rounded bg-slate-800">
                    <div
                      className={`h-2 rounded ${s.hackathon >= 5 ? "bg-rose-400" : s.hackathon >= 3 ? "bg-amber-400" : "bg-emerald-400"}`}
                      style={{ width: `${Math.max(6, (s.total / maxTotal) * 100)}%` }}
                    />
                  </div>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-xs text-slate-500">
              Red = saturated (≥5 hackathon entries found), amber = crowded, green = relatively open. Not a census of all
              1,079 builds; it is the inspected sample, so treat absolute counts as lower bounds.
            </p>
          </Card>
        </div>
        <div>
          <SectionTitle>Top three finalists</SectionTitle>
          <div className="space-y-3">
            {top3.map((i) => (
              <Card key={i.id}>
                <div className="flex items-center justify-between">
                  <div className="font-semibold text-white">
                    #{i.rank} {i.name}
                  </div>
                  <div className="text-lg font-bold text-amber-300">{i.total}/100</div>
                </div>
                <p className="mt-1 text-sm text-slate-300">{i.oneLiner}</p>
                <p className="mt-2 text-xs text-slate-400">{i.rationale}</p>
              </Card>
            ))}
          </div>
        </div>
      </section>

      <section>
        <SectionTitle>Key findings</SectionTitle>
        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <h3 className="font-semibold text-white">What 2026 actually unlocked</h3>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-300">
              <li>X-Ray/Yardstick: native BN254 + Poseidon → on-chain Groth16/UltraHonk verification.</li>
              <li>Yardstick: contracts can create trustlines (CAP-73) and extend TTL precisely (CAP-78).</li>
              <li>Zipper: auth delegation for custom accounts (CAP-71) → policy contracts as signers.</li>
              <li>Adapter: shared executables (CAP-85) → atomic fleet upgrades; 5s ledgers.</li>
              <li>Bell: W muxed-contract addresses, ML-DSA verification, millisecond close times.</li>
              <li>x402 + MPP live on mainnet; CCTP V2 live (May 19); confidential tokens in preview.</li>
            </ul>
          </Card>
          <Card>
            <h3 className="font-semibold text-white">Where the white space is</h3>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-300">
              <li>Financing primitives for RWAs beyond pooled lending: repo, primary-market rails, coupon ops.</li>
              <li>Compliance-aware DeFi that reads issuer authorization from the token itself.</li>
              <li>Policy-driven CCTP treasury rebalancing (strong story, fragile demo).</li>
              <li>Developer tooling for CAP-85 fleets (novel, weak market-fit score).</li>
              <li>Avoid: agent spend vaults, escrows, subscriptions, generic x402/MPP demos, PQ treasuries.</li>
            </ul>
          </Card>
        </div>
      </section>
    </div>
  );
}
