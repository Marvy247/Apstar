import { Badge, Card, KV, PageTitle, toneForVerdict } from "@/components/ui";
import { getIdeas } from "@/lib/queries";

export const dynamic = "force-dynamic";

const cols: { key: string; label: string; max: number }[] = [
  { key: "scoreFeasibility", label: "Feasibility", max: 20 },
  { key: "scoreInnovation", label: "Innovation", max: 25 },
  { key: "scoreMarket", label: "Market fit", max: 20 },
  { key: "scoreStellar", label: "Stellar", max: 15 },
  { key: "scoreTechDiff", label: "Tech diff", max: 10 },
  { key: "scoreDemo", label: "Demo", max: 5 },
  { key: "scoreCode", label: "Code", max: 5 },
];

export default async function IdeasPage() {
  const rows = await getIdeas();

  return (
    <div className="space-y-8">
      <PageTitle
        title="Fifteen researched concepts, scored like a judge"
        subtitle="Weights: feasibility 20 · innovation 25 · market fit 20 · Stellar integration 15 · technical differentiation 10 · demo 5 · code quality 5. Scores were deliberately not inflated; clones and preview-dependent ideas were rejected even when they sound futuristic."
      />

      <div className="overflow-x-auto rounded-xl border border-slate-800">
        <table className="w-full min-w-[1000px] text-left text-sm">
          <thead className="bg-slate-900 text-xs uppercase tracking-wide text-slate-400">
            <tr>
              <th className="px-3 py-3">#</th>
              <th className="px-3 py-3">Concept</th>
              <th className="px-3 py-3">Category</th>
              {cols.map((c) => (
                <th key={c.key} className="px-3 py-3 text-right">
                  {c.label} <span className="text-slate-600">/{c.max}</span>
                </th>
              ))}
              <th className="px-3 py-3 text-right">Total</th>
              <th className="px-3 py-3">Verdict</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800">
            {rows.map((r) => (
              <tr key={r.id} className={r.verdict === "winner" ? "bg-amber-500/5" : "hover:bg-slate-900/60"}>
                <td className="px-3 py-2 text-slate-400">{r.rank}</td>
                <td className="px-3 py-2 font-medium text-white">
                  {r.name}
                  {r.unconventional ? <span className="ml-2 text-xs text-violet-300">unconventional</span> : null}
                </td>
                <td className="px-3 py-2 text-slate-300">{r.category}</td>
                {cols.map((c) => (
                  <td key={c.key} className="px-3 py-2 text-right text-slate-200">
                    {(r as unknown as Record<string, number>)[c.key]}
                  </td>
                ))}
                <td className="px-3 py-2 text-right text-lg font-bold text-amber-300">{r.total}</td>
                <td className="px-3 py-2"><Badge tone={toneForVerdict(r.verdict)}>{r.verdict}</Badge></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="space-y-4">
        {rows.map((r) => (
          <details key={r.id} className="group rounded-xl border border-slate-800 bg-slate-900/60" open={r.verdict === "winner"}>
            <summary className="cursor-pointer list-none px-5 py-4">
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-slate-500">#{r.rank}</span>
                <span className="font-semibold text-white">{r.name}</span>
                <Badge tone={toneForVerdict(r.verdict)}>{r.verdict}</Badge>
                <span className="ml-auto font-bold text-amber-300">{r.total}/100</span>
              </div>
              <p className="mt-1 text-sm text-slate-300">{r.oneLiner}</p>
            </summary>
            <div className="border-t border-slate-800 px-5 py-4">
              <KV k="Exact problem" v={r.problem} />
              <KV k="Target customer" v={r.customer} />
              <KV k="Solution" v={r.solution} />
              <KV k="Why Stellar is essential" v={r.whyStellar} />
              <KV k="Stellar technologies" v={<div className="flex flex-wrap gap-1">{r.stellarTech.map((t) => <Badge key={t} tone="blue">{t}</Badge>)}</div>} />
              <KV k="Competitors" v={r.competitors} />
              <KV k="Hackathon overlap" v={r.hackathonOverlap} />
              <KV k="Differentiation" v={r.differentiation} />
              <KV k="Revenue model" v={r.revenue} />
              <KV k="Complexity" v={r.complexity} />
              <KV k="Hackathon scope" v={r.hackathonScope} />
              <KV k="Score rationale" v={<span className="text-amber-200">{r.rationale}</span>} />
            </div>
          </details>
        ))}
      </div>

      <Card>
        <h2 className="font-semibold text-white">Rejection rules applied</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-300">
          <li>Ordinary clones or ≥3 near-identical submissions → innovation capped at single digits.</li>
          <li>Depends on preview-only or unaudited-in-browser stacks (confidential tokens, cross-chain testnets) → feasibility penalized.</li>
          <li>No convincing paying customer → market fit penalized regardless of technical novelty.</li>
          <li>Stellar used only as a payment rail → Stellar-integration score ≤ 9.</li>
          <li>Core value cannot be demonstrated on-chain within 4 days → excluded from finalists.</li>
        </ul>
      </Card>
    </div>
  );
}
