import { Badge, Card, KV, PageTitle, SectionTitle } from "@/components/ui";

export const dynamic = "force-static";

function Table({ head, rows }: { head: string[]; rows: (string | React.ReactNode)[][] }) {
  return (
    <div className="overflow-x-auto rounded-lg border border-slate-800">
      <table className="w-full min-w-[640px] text-left text-sm">
        <thead className="bg-slate-900 text-xs uppercase tracking-wide text-slate-400">
          <tr>{head.map((h) => <th key={h} className="px-3 py-2">{h}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-slate-800">
          {rows.map((r, i) => (
            <tr key={i} className="align-top">
              {r.map((c, j) => <td key={j} className="px-3 py-2 text-slate-300">{c}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const Code = ({ children }: { children: string }) => (
  <code className="rounded bg-slate-800 px-1 py-0.5 text-[13px] text-amber-200">{children}</code>
);

export default function WinnerPage() {
  return (
    <div className="space-y-12">
      <PageTitle
        title="Apogee Repo — the winning MVP specification"
        subtitle="Tagline: “Put $6B of idle tokenized Treasuries to work.” Positioning: the first compliance-aware term-repo desk for tokenized Treasuries on a public chain, built on Stellar’s native issuer controls."
      />

      {/* IDENTITY */}
      <section className="grid gap-4 md:grid-cols-3">
        <Card>
          <h3 className="font-semibold text-white">Target users</h3>
          <ul className="mt-2 list-disc pl-5 text-sm text-slate-300">
            <li><strong>Borrowers:</strong> treasuries of fintechs, anchors, market makers and funds holding USDY / SAFO / deJTRSY / BENJI needing 1–30 day USDC liquidity.</li>
            <li><strong>Lenders:</strong> stablecoin treasuries wanting secured fixed-term yield.</li>
            <li><strong>Issuers:</strong> want their tokens financeable (and therefore worth holding).</li>
          </ul>
        </Card>
        <Card>
          <h3 className="font-semibold text-white">Main value proposition</h3>
          <p className="mt-2 text-sm text-slate-300">
            Borrow against a tokenized Treasury position instead of redeeming it: keep the yield, skip cut-offs and T+1,
            settle both legs atomically in ~5 seconds, and let the issuer’s own transfer controls govern who can hold the
            collateral — no bespoke KYC layer, no liquidation bots, no 24/7 oracle dependency.
          </p>
        </Card>
        <Card>
          <h3 className="font-semibold text-white">Why repo, not another lending pool</h3>
          <ul className="mt-2 list-disc pl-5 text-sm text-slate-300">
            <li>Fixed term & rate → no utilization curve, no 3 a.m. liquidations.</li>
            <li>NAV needed only at open / margin / close → tolerates daily NAV.</li>
            <li>Bilateral & allowlisted → compatible with fund legal wrappers.</li>
            <li>Title transfer → clean close-out on default (market standard).</li>
          </ul>
        </Card>
      </section>

      {/* COMPETITIVE COMPARISON */}
      <section>
        <SectionTitle>Competitive differentiation (feature comparison)</SectionTitle>
        <Table
          head={["Capability", "Apogee Repo", "Blend / Templar", "Beacon / Mercury / Navline (hackathon)", "Haircut (hackathon)", "Broadridge DLR / Kinexys", "Ondo Nexus"]}
          rows={[
            ["Financing primitive", "Bilateral term repo (title transfer)", "Pooled over-collateralized loans", "Pooled loans on Blend v2", "Risk oracle only", "Term/intraday repo", "Redemption (sell)"],
            ["Pricing", "Fixed rate per trade (RFQ book)", "Utilization curve", "Utilization curve", "n/a", "Negotiated", "NAV"],
            ["Needs 24/7 price feed", "No (NAV at open/margin/close)", "Yes (24h staleness freeze)", "Yes (NAV decay hacks)", "n/a", "No", "No"],
            ["Honours issuer transfer restrictions", <span key="a">Yes — reads SAC <Code>authorized()</Code> for both parties</span>, "Partially (pool must be allowlisted)", "Mock tokens only", "n/a", "Yes (private ledger)", "Yes (KYC)"],
            ["Default handling", "Close-out at NAV, excess returned", "Liquidation auctions", "Liquidation at discount", "n/a", "Bilateral close-out", "n/a"],
            ["Margin call lifecycle", "Yes (call → top-up → claim)", "No (auto-liquidate)", "No", "n/a", "Yes", "n/a"],
            ["Open to non-banks", "Yes", "Yes", "Yes", "Yes", "No", "KYC’d holders"],
            ["Public, verifiable settlement", "Yes (Stellar testnet → mainnet)", "Yes", "Yes", "Yes", "No", "Partly"],
          ]}
        />
      </section>

      {/* FEATURES */}
      <section>
        <SectionTitle>Feature specification</SectionTitle>
        <div className="grid gap-4 md:grid-cols-3">
          <Card>
            <Badge tone="red">P0 — essential for judging</Badge>
            <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-slate-300">
              <li>Lender posts / cancels escrowed cash offer (rate, haircut, term, collateral, expiry).</li>
              <li>Borrower hits offer → <strong>atomic DvP</strong> in one transaction.</li>
              <li>SEP-40 NAV read with staleness guard; haircut math on-chain.</li>
              <li>Repurchase (close) with actual/360 interest; default claim with excess return.</li>
              <li>Compliance gate via collateral SAC <Code>authorized()</Code>; compliance-hold state.</li>
              <li>Desk (order book) + blotter + trade detail UI with wallet signing.</li>
              <li>Events indexer, verify page, evidence.json, ≥25 contract tests, CI.</li>
            </ul>
          </Card>
          <Card>
            <Badge tone="amber">P1 — differentiating</Badge>
            <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-slate-300">
              <li>Margin call → top-up → claim lifecycle with deadlines.</li>
              <li>Roll (extend maturity, capitalize interest) with dual authorization.</li>
              <li>Issuer console: authorize / deauthorize addresses, publish NAV (demo NAV shock).</li>
              <li>Transparency page reading <em>real</em> RedStone mainnet feeds for USDY / deJTRSY (display-only).</li>
              <li>Repo-rate benchmark chart from on-chain trades.</li>
            </ul>
          </Card>
          <Card>
            <Badge tone="green">P2 — if time permits</Badge>
            <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-slate-300">
              <li>Passkey smart account borrower with sponsored fees (Smart Account Kit).</li>
              <li>CAP-84 W-address deal references for cash settlement from custodial accounts.</li>
              <li>Consume Haircut-style attestations as a haircut input (composability story).</li>
              <li>EURC cash leg for euro T-bill collateral (Spiko EUTBL).</li>
            </ul>
          </Card>
        </div>
      </section>

      {/* ARCHITECTURE */}
      <section>
        <SectionTitle>Architecture</SectionTitle>
        <Card>
          <pre className="overflow-x-auto text-xs leading-relaxed text-slate-300">{`
┌──────────────────────────── Browser (Next.js 16 / React 19 / Tailwind) ────────────────────────────┐
│  Desk (order book)  │  Blotter  │  Trade detail (timeline + actions)  │  Issuer console  │ Verify │
│  Stellar Wallets Kit (Freighter/xBull) → simulate → sign auth entries → submit via Soroban RPC    │
└───────────┬──────────────────────────────────────────────────────────────────┬────────────────────┘
            │ REST (read models)                                              │ RPC (tx submit / simulate)
┌───────────▼───────────────── Next.js API routes (Node 22) ───────────────┐  │
│ /api/book /api/trades /api/trades/[id] /api/nav /api/verify              │  │
│ Indexer worker: RPC getEvents(repo_desk) → Postgres (offers, trades,     │  │
│ events, nav_prices) · NAV publisher (cron) · rate limits · no custody    │  │
└───────────┬──────────────────────────────────────────────────────────────┘  │
            │                                                                 │
┌───────────▼──────────────────────── Stellar testnet (Protocol 30) ─────────▼────────────────────┐
│ repo_desk (Soroban)  ──reads──▶ nav_oracle (SEP-40)  /  Reflector / RedStone (SEP-40)            │
│      │ transfer / authorized()                                                                   │
│      ├──▶ tTBILL SAC (AUTH_REQUIRED | AUTH_REVOCABLE | AUTH_CLAWBACK_ENABLED; issuer = demo TA)  │
│      └──▶ tUSDC SAC (test dollar, labelled)  or Circle testnet USDC                              │
└──────────────────────────────────────────────────────────────────────────────────────────────────┘`}</pre>
        </Card>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <Card>
            <h3 className="font-semibold text-white">Component responsibilities</h3>
            <KV k="repo_desk" v="Custody of escrowed cash and posted collateral; all state transitions; interest and haircut math; compliance checks; events." />
            <KV k="nav_oracle" v="SEP-40-compliant feed the demo issuer publishes NAV to; identical interface to RedStone/Reflector so production swaps feeds by config." />
            <KV k="Indexer" v="Pulls contract events from RPC into Postgres read models; never signs; idempotent by (tx hash, event index)." />
            <KV k="Frontend" v="Builds invocations with generated TypeScript bindings, simulates, collects signatures from the user’s wallet, submits, then links to stellar.expert." />
            <KV k="Issuer console" v="Demo transfer agent: set_authorized on the SAC, publish NAV. Clearly labelled as testnet role." />
          </Card>
          <Card>
            <h3 className="font-semibold text-white">Security model</h3>
            <ul className="list-disc space-y-1 pl-5 text-sm text-slate-300">
              <li>No server-side custody of user keys; backend keys only for indexer (none) and NAV publisher (admin of nav_oracle).</li>
              <li>Every mutating function starts with <Code>require_auth</Code> of the economically responsible party; roll needs both.</li>
              <li>Checked arithmetic (i128), explicit error enum, status guards against double close/claim, re-entrancy impossible (no callbacks).</li>
              <li>Fail-closed oracle: stale NAV (&gt; max_age) rejects open/margin/default valuation.</li>
              <li>Compliance-hold: if a counterparty is deauthorized by the issuer, assets stay in contract until re-authorized (no stuck-forever path: admin-free timeout returns to original owner after 30 days).</li>
              <li>Precise TTL extension (CAP-78) on trade entries proportional to term; instance storage for config only.</li>
            </ul>
          </Card>
        </div>
      </section>

      {/* CONTRACTS */}
      <section>
        <SectionTitle>Soroban contracts</SectionTitle>
        <Card>
          <h3 className="font-semibold text-white">1 · repo_desk (Rust, soroban-sdk 30)</h3>
          <p className="mt-1 text-sm text-slate-400">Purpose: bilateral term repo with escrowed offers, atomic DvP, lifecycle management and compliance gates.</p>
          <div className="mt-3">
            <h4 className="mb-2 text-sm font-semibold text-slate-200">Storage</h4>
            <Table
              head={["Key", "Kind", "Contents"]}
              rows={[
                ["Config", "instance", "admin, fee_bps, fee_recipient, max_nav_age_secs (default 129,600 = 36h), grace_secs, margin_deadline_secs, min_term_secs"],
                ["Oracle(collateral_token)", "instance", "SEP-40 contract address + asset identifier + maintenance_bps + max_haircut_bps per eligible collateral"],
                ["Offer(id)", "persistent", "maker, cash_token, collateral_token, principal_remaining, rate_bps, haircut_bps, term_secs, expiry_ts, status"],
                ["Trade(id)", "persistent", "lender, borrower, cash_token, collateral_token, principal, collateral_amount, rate_bps, haircut_bps, nav_open, open_ts, maturity_ts, status {Open, MarginCalled(deadline), Closed, Defaulted, ComplianceHold}, interest_paid"],
                ["NextOfferId / NextTradeId", "instance", "u64 counters"],
              ]}
            />
          </div>
          <div className="mt-4">
            <h4 className="mb-2 text-sm font-semibold text-slate-200">Public functions</h4>
            <Table
              head={["Function", "Auth", "Behaviour", "Event"]}
              rows={[
                [<Code key="i">init(admin, fee_bps, fee_recipient, params)</Code>, "deployer", "One-time configuration.", "initialized"],
                [<Code key="o">set_collateral(admin, token, oracle, asset, maintenance_bps, max_haircut_bps)</Code>, "admin", "Registers eligible collateral and its SEP-40 feed.", "collateral_set"],
                [<Code key="p">post_offer(maker, cash_token, collateral_token, principal_max, rate_bps, haircut_bps, term_secs, expiry_ts) → u64</Code>, "maker", "Escrows principal_max cash into contract; validates collateral eligibility and haircut bounds.", "offer_posted"],
                [<Code key="c">cancel_offer(maker, id)</Code>, "maker", "Returns remaining escrow; status Cancelled.", "offer_cancelled"],
                [<Code key="op">open(taker, offer_id, principal) → u64</Code>, "taker", "Reads NAV (fail if stale); collateral = principal·(1+haircut)/NAV; checks authorized(lender) and authorized(borrower) on collateral SAC when it has an admin; transfers collateral taker→contract and cash contract→taker; decrements offer; creates Trade.", "trade_opened"],
                [<Code key="cl">close(borrower, trade_id)</Code>, "borrower", "Allowed after min_term; repays principal + interest (actual/360, bps) + fee to lender/fee recipient; returns collateral unless borrower deauthorized → ComplianceHold.", "trade_closed"],
                [<Code key="m">margin_call(lender, trade_id)</Code>, "lender", "If collateral·NAV < principal·(1+maintenance) sets MarginCalled with deadline.", "margin_called"],
                [<Code key="t">top_up(borrower, trade_id, amount)</Code>, "borrower", "Adds collateral; clears margin call if ratio restored.", "collateral_topped"],
                [<Code key="r">roll(borrower, lender, trade_id, new_term_secs, new_rate_bps)</Code>, "both", "Capitalizes accrued interest into principal; extends maturity.", "trade_rolled"],
                [<Code key="d">claim_default(lender, trade_id)</Code>, "lender", "After maturity+grace or missed margin deadline: lender receives collateral worth debt at current NAV; excess returned to borrower; status Defaulted.", "trade_defaulted"],
                [<Code key="rel">release_hold(caller, trade_id)</Code>, "anyone", "Delivers held assets once the recipient is authorized again (or after hold timeout).", "hold_released"],
                [<Code key="q">quote(trade_id) → Quote</Code>, "none", "Read-only: accrued interest, debt, collateral value, ratio, status, seconds to maturity.", "—"],
                [<Code key="b">get_offer / get_trade / list_ids</Code>, "none", "Read models for UI fallbacks.", "—"],
              ]}
            />
          </div>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <div>
              <h4 className="mb-2 text-sm font-semibold text-slate-200">Interest and haircut math</h4>
              <pre className="overflow-x-auto rounded bg-slate-900 p-3 text-xs text-slate-300">{`interest = principal * rate_bps * max(elapsed, 86400) / (10_000 * 360 * 86400)
collateral_amount = principal * (10_000 + haircut_bps) * 10^nav_decimals / (10_000 * nav)
margin_ok = collateral_amount * nav / 10^nav_decimals >= principal * (10_000 + maintenance_bps) / 10_000
default payout: lender_gets = min(collateral, debt * 10^dec / nav); borrower_gets = collateral - lender_gets`}</pre>
            </div>
            <div>
              <h4 className="mb-2 text-sm font-semibold text-slate-200">Interactions with other contracts</h4>
              <ul className="list-disc space-y-1 pl-5 text-sm text-slate-300">
                <li><Code>token::TokenClient</Code> transfer for both legs (SEP-41).</li>
                <li><Code>token::StellarAssetClient::authorized(addr)</Code> wrapped in <Code>try_</Code>; if the collateral is not a SAC (no admin) the check is skipped.</li>
                <li>SEP-40 client: <Code>lastprice(asset) → Option&lt;PriceData&gt;</Code>, <Code>decimals()</Code>.</li>
                <li>Fee recipient receives fee_bps of interest (not principal) to keep repo economics honest.</li>
              </ul>
            </div>
          </div>
        </Card>
        <Card className="mt-4">
          <h3 className="font-semibold text-white">2 · nav_oracle (SEP-40)</h3>
          <p className="mt-1 text-sm text-slate-300">
            Functions: <Code>base()</Code>, <Code>assets()</Code>, <Code>decimals()</Code> (14, matching Reflector), <Code>resolution()</Code>,
            <Code>lastprice(asset)</Code>, <Code>price(asset, ts)</Code>, <Code>prices(asset, n)</Code>, admin <Code>set_price(asset, price, ts)</Code>. Stores a bounded ring of
            PriceData per asset in persistent storage. Events: <Code>price_set</Code>. In production the desk points at RedStone/Reflector feeds
            with identical calls.
          </p>
        </Card>
        <Card className="mt-4">
          <h3 className="font-semibold text-white">3 · Test assets (labelled)</h3>
          <p className="mt-1 text-sm text-slate-300">
            <strong>tTBILL</strong>: classic asset from a demo issuer with AUTH_REQUIRED | AUTH_REVOCABLE | AUTH_CLAWBACK_ENABLED, SAC deployed; the
            issuer must <Code>set_authorized(repo_desk, true)</Code> and authorize each counterparty — exactly how BENJI/WTGXX-style tokens behave.
            <strong> tUSDC</strong>: self-issued test dollar (or Circle testnet USDC if faucet throughput allows). Both are mocks and the README says so.
          </p>
        </Card>
      </section>

      {/* FLOWS */}
      <section>
        <SectionTitle>Transaction flows users perform</SectionTitle>
        <Table
          head={["Step", "Signer", "Transaction", "Judge verifies"]}
          rows={[
            ["Issuer authorizes desk and counterparties", "Issuer", "SAC set_authorized ×3", "stellar.expert shows authorization events"],
            ["Issuer publishes NAV", "Issuer", "nav_oracle.set_price(tTBILL, 1.0012e14)", "lastprice read via Lab"],
            ["Lender posts offer", "Lender", "repo_desk.post_offer → tUSDC moves to contract", "offer_posted event + contract balance"],
            ["Borrower opens repo", "Borrower", "repo_desk.open → tTBILL in, tUSDC out, single tx", "two transfer events + trade_opened in one tx hash"],
            ["NAV shock + margin call", "Issuer, then Lender", "set_price(0.97) → margin_call", "margin_called with deadline"],
            ["Top-up", "Borrower", "top_up(amount)", "collateral_topped; quote() ratio restored"],
            ["Close (repurchase)", "Borrower", "close → principal+interest to lender, collateral back", "trade_closed; balances reconcile"],
            ["Default path", "Lender", "claim_default after maturity+grace", "trade_defaulted; excess returned"],
          ]}
        />
      </section>

      {/* FRONTEND / BACKEND */}
      <section className="grid gap-4 lg:grid-cols-2">
        <Card>
          <SectionTitle>Frontend screens & user journey</SectionTitle>
          <ol className="list-decimal space-y-2 pl-5 text-sm text-slate-300">
            <li><strong>Landing</strong>: the $6B / 0.1% problem, how repo works in three panels, live stats from the indexer.</li>
            <li><strong>Desk</strong>: order book of lend offers (rate, haircut, term, size, collateral); “Post offer” drawer; “Hit offer” dialog showing required collateral at current NAV, interest at maturity, simulation result before signing.</li>
            <li><strong>Blotter</strong>: your open/closed trades; accrued interest ticking; collateral ratio with margin threshold; status badges.</li>
            <li><strong>Trade detail</strong>: on-chain event timeline with explorer links; contextual actions (close / top-up / margin call / roll / claim).</li>
            <li><strong>Issuer console</strong>: authorize/deauthorize, publish NAV — labelled testnet transfer agent.</li>
            <li><strong>Transparency</strong>: real RedStone mainnet NAVs for USDY/deJTRSY with timestamps (display-only).</li>
            <li><strong>Verify</strong>: contract IDs, wasm hashes, reproducible build command, every evidence tx with links, <Code>npm run verify</Code>.</li>
          </ol>
        </Card>
        <Card>
          <SectionTitle>Backend services, APIs, tables</SectionTitle>
          <KV k="Services" v="Indexer (RPC getEvents poller, cursor persisted), NAV publisher (cron/GitHub Action), verify script, rate-limited API." />
          <KV k="APIs" v="GET /api/book · GET /api/trades?party= · GET /api/trades/[id] · GET /api/nav · GET /api/verify · POST /api/indexer/run (secured)" />
          <KV k="Tables" v="offers(id, maker, tokens, remaining, rate_bps, haircut_bps, term, expiry, status) · trades(id, lender, borrower, principal, collateral, rate, nav_open, open_ts, maturity_ts, status) · events(tx_hash, index, type, payload, ledger, ts) · nav_prices(asset, price, ts, source) · indexer_cursor" />
          <KV k="Integrations" v={<ul className="list-disc pl-5"><li>@stellar/stellar-sdk 17.4+ (rpc.Server, contract bindings) — developers.stellar.org/docs/tools/sdks</li><li>Stellar Wallets Kit — github.com/Creit-Tech/Stellar-Wallets-Kit</li><li>Stellar CLI 30.0.1+ for build/deploy/bindings — developers.stellar.org/docs/tools/cli</li><li>SEP-40 interface — github.com/stellar/stellar-protocol/blob/master/ecosystem/sep-0040.md</li><li>SAC admin/auth semantics — developers.stellar.org/docs/tokens/stellar-asset-contract</li><li>RedStone Stellar feeds (mainnet, transparency page) — redstone.finance blog, Aug 2026</li><li>Smart Account Kit (P2) — github.com/stellar/smart-account-kit</li></ul>} />
        </Card>
      </section>

      {/* DEMO */}
      <section>
        <SectionTitle>End-to-end demonstration (3–4 minutes)</SectionTitle>
        <Card>
          <ol className="list-decimal space-y-2 pl-5 text-sm text-slate-300">
            <li><strong>0:00 Problem</strong> — landing shows $6B on Stellar, 0.1% used; one sentence: “holders redeem because they can’t borrow.”</li>
            <li><strong>0:30 Compliance</strong> — issuer console authorizes the desk, lender, borrower on tTBILL (real SAC set_authorized txs).</li>
            <li><strong>1:00 Offer</strong> — lender posts 100,000 tUSDC at 5.25%, 2% haircut, 7-day term; cash visibly escrowed on-chain.</li>
            <li><strong>1:30 Atomic DvP</strong> — borrower hits it; one transaction moves 102,000/NAV tTBILL in and 100,000 tUSDC out. Open stellar.expert: two transfer events, one hash.</li>
            <li><strong>2:15 NAV shock</strong> — issuer publishes NAV 0.97; lender triggers margin call; borrower tops up; ratio restored. (“Programmable margin — discussed everywhere, deployed nowhere at scale.”)</li>
            <li><strong>2:50 Repurchase</strong> — borrower closes early: principal + 1-day interest paid, collateral returned; balances reconcile.</li>
            <li><strong>3:15 Default</strong> — second trade with a 2-minute term already matured; lender claims; collateral worth debt delivered, excess returned.</li>
            <li><strong>3:40 Verify</strong> — Verify page: contract IDs, wasm hash, 25+ tests passing, CI badge, <Code>npm run verify</Code> output.</li>
          </ol>
          <p className="mt-3 text-xs text-slate-500">
            Everything on-chain is real on testnet. Mocked: the collateral token and the NAV publisher (clearly labelled). A judge can run the whole
            flow in three commands with Friendbot-funded accounts.
          </p>
        </Card>
      </section>

      {/* WEAKNESSES */}
      <section>
        <SectionTitle>Three biggest weaknesses and mitigations</SectionTitle>
        <div className="grid gap-4 md:grid-cols-3">
          <Card>
            <h3 className="font-semibold text-rose-300">“Isn’t this just lending?”</h3>
            <p className="mt-2 text-sm text-slate-300">Mitigate with the comparison table above on the landing page, a 30-second “repo vs pool” explainer, and by shipping the lifecycle features pools cannot have (fixed term, margin call, roll, close-out).</p>
          </Card>
          <Card>
            <h3 className="font-semibold text-rose-300">Mock collateral and NAV</h3>
            <p className="mt-2 text-sm text-slate-300">Label everything; mirror real issuer flags exactly; make the desk token-agnostic so swapping to the USDY SAC is config; show live RedStone mainnet NAVs on the transparency page as real data.</p>
          </Card>
          <Card>
            <h3 className="font-semibold text-rose-300">Regulatory nuance</h3>
            <p className="mt-2 text-sm text-slate-300">Position as infrastructure for permissioned counterparties the issuer already authorizes; no retail offer; document that compliance is enforced by the issuer’s controls, not by the desk.</p>
          </Card>
        </div>
      </section>

      {/* JUDGING */}
      <section>
        <SectionTitle>Judging optimization (100 points)</SectionTitle>
        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <h3 className="font-semibold text-white">Working product (30)</h3>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-300">
              <li>Live URL + one-command local run + Friendbot-funded demo roles.</li>
              <li>Every claim has a tx hash in evidence.json and a verify script that re-checks via RPC.</li>
              <li>Fresh in-window deployment on Dec 29; commit history shows work inside the window.</li>
            </ul>
            <h3 className="mt-4 font-semibold text-white">Innovation (25)</h3>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-300">
              <li>First public-chain term repo for tokenized Treasuries; compliance read from the token; margin lifecycle on-chain.</li>
              <li>Explicit contrast with four hackathon lending entries and with private-ledger incumbents.</li>
            </ul>
          </Card>
          <Card>
            <h3 className="font-semibold text-white">Market fit (25)</h3>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-300">
              <li>Quantified gap: $6B on Stellar, 0.1% used (RedStone/Allium); $7.5T/month private repo precedent (Broadridge).</li>
              <li>SDF’s own Dec 21 statement naming repo as the next step; bank-regulator FAQ (Mar 5 2026) treating tokenized securities as eligible collateral.</li>
              <li>Named buyer personas and a bps-on-interest revenue model.</li>
            </ul>
            <h3 className="mt-4 font-semibold text-white">Code quality (20)</h3>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-300">
              <li>≥25 Rust tests incl. AUTH_REQUIRED SAC in test env; clippy -D warnings; checked math; typed errors.</li>
              <li>Generated TS bindings, zod-validated API, Vitest + Playwright smoke, CI on every push.</li>
              <li>README with architecture diagram, interface table, honest limitations, rubric mapping, SECURITY.md.</li>
            </ul>
          </Card>
        </div>
        <Card className="mt-4">
          <h3 className="font-semibold text-white">Final judging checklist</h3>
          <div className="mt-2 grid gap-1 text-sm text-slate-300 md:grid-cols-2">
            {[
              "Public repo, MIT license, README with 3-command run",
              "Contract IDs + wasm hashes + reproducible build command",
              "evidence.json with every tx hash; npm run verify passes",
              "Live Vercel link with labelled demo roles",
              "Demo video (optional per rules, but recorded) under 4 minutes",
              "Only in-window work; fresh deployment Dec 29",
              "Tests: cargo test ≥25, vitest, e2e script",
              "Limitations section: testnet, unaudited, mock collateral/NAV",
              "Rubric mapping table in README",
              "DoraHacks BUIDL submitted by 17:00 UTC Dec 29",
            ].map((c) => (
              <div key={c} className="flex items-start gap-2"><span className="mt-1 h-2 w-2 rounded-sm border border-amber-400" />{c}</div>
            ))}
          </div>
        </Card>
      </section>

      {/* TESTING / DEPLOY / COMMERCIAL */}
      <section className="grid gap-4 lg:grid-cols-2">
        <Card>
          <SectionTitle>Testing & deployment strategy</SectionTitle>
          <ul className="list-disc space-y-1 pl-5 text-sm text-slate-300">
            <li><strong>Unit (Rust):</strong> soroban-sdk testutils with <Code>register_stellar_asset_contract_v2</Code> + issuer flags to test authorization paths, stale oracle, math edges, status guards.</li>
            <li><strong>Integration:</strong> scripts/e2e.sh against testnet using Stellar CLI; produces evidence.json.</li>
            <li><strong>Frontend:</strong> Vitest for math/formatters; Playwright smoke for desk → open → close in demo mode.</li>
            <li><strong>Deployment:</strong> CLI deploy with aliases; deployments/testnet.json committed; Vercel for web; GitHub Actions cron for NAV publisher and indexer tick.</li>
            <li><strong>Reproducibility:</strong> pinned toolchain (Rust 1.9x, CLI 30.0.1, SDK 30.x), optimized wasm hash printed in README.</li>
          </ul>
        </Card>
        <Card>
          <SectionTitle>Commercial opportunities after the hackathon</SectionTitle>
          <ul className="list-disc space-y-1 pl-5 text-sm text-slate-300">
            <li>White-label desks for RWA issuers (Spiko, Ondo, Centrifuge) to make their tokens financeable on day one.</li>
            <li>Repo-rate benchmark for tokenized Treasuries (data product; Broadridge already sells DLR data via Bloomberg).</li>
            <li>Anchor/fintech treasury liquidity in emerging markets: borrow USDC against USDY instead of redeeming during FX squeezes.</li>
            <li>Composability: Haircut-style attestations as haircut inputs; Blend/Templar pools as lenders of last resort.</li>
            <li>Mainnet path: audit, Taurus-custodied participants, EURC/EUTBL leg, DTCC-connected assets in 2027.</li>
          </ul>
        </Card>
      </section>
    </div>
  );
}
