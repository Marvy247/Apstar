import Link from "next/link";
import { Badge, Card, PageTitle, toneForQuality, toneForThreat } from "@/components/ui";
import { getCategoryStats, getSubmissions } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function CompetitionPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string }>;
}) {
  const { category } = await searchParams;
  const [rows, stats] = await Promise.all([getSubmissions(category || undefined), getCategoryStats()]);

  return (
    <div className="space-y-8">
      <PageTitle
        title="Competitive intelligence database"
        subtitle="Full Orbit submissions inspected via their public repositories (DoraHacks pages block automated access), plus the incumbents on Stellar and other chains that a judge would compare against. Threat is measured against the winning concept (Apogee Repo)."
      />

      <div className="flex flex-wrap gap-2">
        <Link
          href="/competition"
          className={`rounded-full border px-3 py-1 text-sm ${!category ? "border-amber-400 text-amber-300" : "border-slate-700 text-slate-300 hover:bg-slate-800"}`}
        >
          All ({stats.reduce((a, s) => a + s.total, 0)})
        </Link>
        {stats.map((s) => (
          <Link
            key={s.category}
            href={`/competition?category=${encodeURIComponent(s.category)}`}
            className={`rounded-full border px-3 py-1 text-sm ${category === s.category ? "border-amber-400 text-amber-300" : "border-slate-700 text-slate-300 hover:bg-slate-800"}`}
          >
            {s.category} ({s.total})
          </Link>
        ))}
      </div>

      <Card>
        <h2 className="font-semibold text-white">Saturation verdicts</h2>
        <div className="mt-3 grid gap-3 text-sm md:grid-cols-3">
          <div>
            <div className="mb-1 font-medium text-rose-300">Saturated — avoid</div>
            <ul className="list-disc pl-5 text-slate-300">
              <li>AI agent spending-policy vaults (≥6 near-identical, three literally named OrbitGuard)</li>
              <li>Milestone / freelance / agent escrows (≥5)</li>
              <li>Subscriptions & scheduled payments (Berth, OrbitPay, Paystream)</li>
              <li>Generic x402 / MPP &quot;agent pays API&quot; demos</li>
            </ul>
          </div>
          <div>
            <div className="mb-1 font-medium text-amber-300">Crowded — differentiate hard</div>
            <ul className="list-disc pl-5 text-slate-300">
              <li>RWA collateral via pooled lending (Haircut, Beacon, Mercury, Navline)</li>
              <li>Protocol-30 showcases: W addresses + ML-DSA treasuries (BellVault, QuasarVault)</li>
              <li>Payroll / pensions / savings circles</li>
            </ul>
          </div>
          <div>
            <div className="mb-1 font-medium text-emerald-300">Open — found no entry</div>
            <ul className="list-disc pl-5 text-slate-300">
              <li>Term repo / secured financing with title transfer</li>
              <li>Primary-market subscription/redemption rails for tokenized funds</li>
              <li>Coupon/dividend distribution ops for tokenized credit</li>
              <li>CAP-85 fleet-upgrade tooling; CCTP policy rebalancing</li>
            </ul>
          </div>
        </div>
      </Card>

      <div className="overflow-x-auto rounded-xl border border-slate-800">
        <table className="w-full min-w-[900px] text-left text-sm">
          <thead className="bg-slate-900 text-xs uppercase tracking-wide text-slate-400">
            <tr>
              <th className="px-4 py-3">Project</th>
              <th className="px-4 py-3">Category</th>
              <th className="px-4 py-3">Scope</th>
              <th className="px-4 py-3">What it does</th>
              <th className="px-4 py-3">Stellar tech</th>
              <th className="px-4 py-3">Quality</th>
              <th className="px-4 py-3">Threat</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800">
            {rows.map((r) => (
              <tr key={r.id} className="align-top hover:bg-slate-900/60">
                <td className="px-4 py-3 font-medium text-white">
                  {r.repoUrl ? (
                    <a href={r.repoUrl} target="_blank" rel="noreferrer" className="hover:text-amber-300 hover:underline">
                      {r.name}
                    </a>
                  ) : (
                    r.name
                  )}
                </td>
                <td className="px-4 py-3 text-slate-300">{r.category}</td>
                <td className="px-4 py-3 text-slate-400">{r.scope}</td>
                <td className="px-4 py-3 text-slate-300">
                  {r.summary}
                  {r.notes ? <div className="mt-1 text-xs text-slate-500">{r.notes}</div> : null}
                </td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap gap-1">
                    {r.stellarTech.map((t) => (
                      <Badge key={t} tone="blue">{t}</Badge>
                    ))}
                  </div>
                </td>
                <td className="px-4 py-3"><Badge tone={toneForQuality(r.quality)}>{r.quality}</Badge></td>
                <td className="px-4 py-3"><Badge tone={toneForThreat(r.threat)}>{r.threat}</Badge></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-slate-500">
        Method note: ~35 Full Orbit repositories were read in depth (README, contract interfaces, test counts, deployment
        evidence). With 1,079 builds the inspected sample is not exhaustive; absence of a concept here lowers but does not
        eliminate the chance that another team built it.
      </p>
    </div>
  );
}
