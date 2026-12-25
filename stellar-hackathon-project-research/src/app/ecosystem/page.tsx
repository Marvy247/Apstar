import { Badge, Card, KV, PageTitle, SectionTitle, toneForMaturity } from "@/components/ui";
import { getEcosystem } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function EcosystemPage() {
  const rows = await getEcosystem();
  const areas = Array.from(new Set(rows.map((r) => r.area)));

  return (
    <div className="space-y-10">
      <PageTitle
        title="Stellar ecosystem technical research"
        subtitle="For every capability: what it does, how mature it is, where it is available, what you can build, limitations, and the commercial opening. Maturity labels distinguish mainnet, testnet, developer preview and experimental."
      />

      <Card>
        <SectionTitle>What Soroban makes practical that is hard elsewhere</SectionTitle>
        <ul className="list-disc space-y-1 pl-5 text-sm text-slate-300">
          <li>
            <strong>Issuer controls inside contracts:</strong> the Stellar Asset Contract applies AUTH_REQUIRED, AUTH_REVOCABLE and
            clawback to contract balances; a contract can call <code>authorized(addr)</code>. On EVM this needs ERC-3643-style
            permission layers per token.
          </li>
          <li>
            <strong>Authorization-entry model:</strong> users sign specific invocations (not blanket allowances), enabling x402/MPP
            and multi-party atomic flows with explicit <code>require_auth</code> per party.
          </li>
          <li>
            <strong>Deterministic fees and 5s finality</strong> (~0.00001 XLM/tx) make micro-settlement and daily repo legs
            economical.
          </li>
          <li>
            <strong>Native ZK and PQ host functions</strong> (BN254, Poseidon, ML-DSA) verified in core, cheaper than Wasm
            implementations.
          </li>
          <li>
            <strong>Classic + Soroban interop:</strong> SDEX path payments, claimable balances, trustline creation from contracts
            (CAP-73), muxed addresses for per-customer references (CAP-67/84).
          </li>
        </ul>
      </Card>

      {areas.map((area) => (
        <section key={area}>
          <SectionTitle>{area}</SectionTitle>
          <div className="grid gap-4 lg:grid-cols-2">
            {rows
              .filter((r) => r.area === area)
              .map((r) => (
                <Card key={r.id}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-semibold text-white">{r.name}</h3>
                    <Badge tone={toneForMaturity(r.maturity)}>{r.maturity}</Badge>
                  </div>
                  <div className="mt-3">
                    <KV k="What it does" v={r.whatItDoes} />
                    <KV k="Availability" v={r.availability} />
                    <KV k="Build with it" v={r.buildWith} />
                    <KV k="Limitations" v={r.limitations} />
                    <KV k="Opportunity" v={<span className="text-amber-200">{r.opportunity}</span>} />
                    {r.sourceUrl ? (
                      <KV
                        k="Source"
                        v={
                          <a href={r.sourceUrl} target="_blank" rel="noreferrer" className="break-all text-sky-300 hover:underline">
                            {r.sourceUrl}
                          </a>
                        }
                      />
                    ) : null}
                  </div>
                </Card>
              ))}
          </div>
        </section>
      ))}
    </div>
  );
}
