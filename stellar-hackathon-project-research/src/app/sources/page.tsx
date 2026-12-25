import { Card, PageTitle, SectionTitle } from "@/components/ui";
import { getSources } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function SourcesPage() {
  const rows = await getSources();
  const topics = Array.from(new Set(rows.map((r) => r.topic)));
  return (
    <div className="space-y-8">
      <PageTitle
        title="Source references"
        subtitle="Official Stellar documentation and original technology providers were prioritized. Third-party summaries are included only where the primary source was behind a wall or where they added verified market data."
      />
      <Card>
        <h3 className="font-semibold text-white">Uncertainties stated plainly</h3>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-300">
          <li>DoraHacks pages (hackathon detail, builds list, individual BUIDLs) refused automated fetches from this environment; counts (1,079 builds / 1,975 hackers) come from a search-engine snapshot of the official page dated Dec 25 2026 and may have grown since.</li>
          <li>The competitive database reflects ~35 repositories read in depth plus incumbents; it is a strong sample, not a census.</li>
          <li>Testnet oracle contract addresses for Reflector/RedStone were taken from a competitor README and must be re-verified against reflector.network and RedStone docs before use.</li>
          <li>Circle testnet USDC faucet throughput (20 per request / 2h) was reported by another team; if it blocks the demo, use a labelled self-issued test dollar.</li>
        </ul>
      </Card>
      {topics.map((topic) => (
        <section key={topic}>
          <SectionTitle>{topic}</SectionTitle>
          <ul className="space-y-2">
            {rows
              .filter((r) => r.topic === topic)
              .map((r) => (
                <li key={r.id} className="rounded-lg border border-slate-800 bg-slate-900/60 p-3 text-sm">
                  <a href={r.url} target="_blank" rel="noreferrer" className="font-medium text-sky-300 hover:underline">
                    {r.title}
                  </a>
                  <div className="break-all text-xs text-slate-500">{r.url}</div>
                  {r.note ? <div className="mt-1 text-xs text-amber-200">{r.note}</div> : null}
                </li>
              ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
