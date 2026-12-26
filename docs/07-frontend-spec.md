# 07 · Frontend specification

**Status:** ✅ frozen · **Owner:** frontend · **Depends on:** `01`, `06`, `08` (design system)

The web app is the demo. It must make an institutional repo lifecycle legible in under four minutes, with every number
traceable to a transaction. It is **not** a generic dashboard and it is **not** a trading terminal clone: six screens,
one job each.

```
dashboard/app/
├── (marketing)/page.tsx            # /
├── (app)/layout.tsx                # shell: sidebar, top bar, wallet, freshness banner
├── (app)/desk/page.tsx             # /desk
├── (app)/blotter/page.tsx          # /blotter
├── (app)/trades/[id]/page.tsx      # /trades/1
├── (app)/issuer/page.tsx           # /issuer
├── (app)/transparency/page.tsx     # /transparency
├── (app)/verify/page.tsx           # /verify
└── api/…                           # see doc 06
```

---

## 1. Principles

1. **One primary action per screen.** Desk = take liquidity. Blotter = manage positions. Trade = act on one trade.
2. **The confirm dialog is the contract.** Before signing, the user sees exactly what moves, in which direction, plus
   the rate/term/haircut. No blind signing.
3. **Freshness is visible.** Every list shows its ledger; every NAV shows its age; stale data disables the actions that
   depend on it and says why.
4. **No secrets, no custody.** The app never asks for a secret key. Wallet only.
5. **Numbers are strings until formatted.** Use `bigint` + `formatUnits`; never `parseFloat` on an amount.
6. **Degrade, don't die.** RPC/DB failures leave the app readable, with a banner and disabled actions.

---

## 2. Routes and data

| Route | Rendering | Data needed | Auth |
| --- | --- | --- | --- |
| `/` | Static + small server islands | `stats` (optional, cached), constants | none |
| `/desk` | Server shell + client table | `book`, `nav`, deployment config | wallet to act |
| `/blotter` | Client (wallet-scoped) | `trades?party=` | wallet |
| `/trades/[id]` | Server shell + client island | `trades/[id]` (incl. quote + events) | wallet to act |
| `/issuer` | Client | issuer flags, authorization table, NAV, config | wallet = issuer/admin |
| `/transparency` | Server + client chart | `nav` history, mainnet feed | none |
| `/verify` | Server + client re-check | `verify`, evidence | none |

Search params: `/desk?collateral=TBILL&term=7d&sort=rate_asc`; `/blotter?role=borrower&status=Open`.

---

## 3. App shell (`(app)/layout.tsx`)

```
┌───────────────────────────────────────────────────────────────────────────────┐
│ [Apstar logo]   Desk   Blotter   Issuer   Transparency   Verify     [wallet]  │
├───────────────┬───────────────────────────────────────────────────────────────┤
│ FreshnessBar  │  "Indexed to ledger 1,234,567 · 4s ago"        [Testnet]      │
├───────────────┴───────────────────────────────────────────────────────────────┤
│                                                                               │
│  page content (max-width 1280, 24px gutters)                                  │
│                                                                               │
└───────────────────────────────────────────────────────────────────────────────┘
```

- Sidebar collapses to a top bar under `md`. Navigation uses the logo + 5 links; on mobile a sheet.
- `WalletButton`: disconnected → "Connect wallet"; connected → identicon + truncated address + role chip
  (Lender/Borrower/Issuer/Viewer, derived from deployment config), dropdown with copy, explorer, disconnect.
- `NetworkBadge`: always visible. If the wallet's network is not testnet, a red banner: "Wallet is on a different
  network. Switch to Testnet to sign."
- `FreshnessBanner`: shows indexer ledger and lag; amber if lag > 60 ledgers, red if RPC down.
- Footer: "Testnet demo · contracts unaudited · TBILL/TUSDC are demo instruments · GitHub · Docs".

### 3.1 Wallet provider

Pin `@creit.tech/stellar-wallets-kit@2.8.0` exactly. The scoped `@stellar-wallets-kit/*` packages are V3 beta
(`3.0.0-beta.2`) and MUST NOT be used during the hackathon.

```tsx
// components/wallet/wallet-provider.tsx  ("use client")
"use client";
import { StellarWalletsKit } from "@creit.tech/stellar-wallets-kit/sdk";
import { defaultModules } from "@creit.tech/stellar-wallets-kit/modules/utils";
import { Networks } from "@creit.tech/stellar-wallets-kit/types";

let initialised = false;
export function ensureKit() {
  if (initialised) return;
  StellarWalletsKit.init({ modules: defaultModules(), network: Networks.TESTNET });
  initialised = true;
}

export async function connectWallet() {
  ensureKit();
  const { address } = await StellarWalletsKit.authModal();
  return address;
}
```

Rules:

- Import the kit **only** in client components. `ensureKit()` is idempotent and guarded (module-level flag, plus a
  dynamic import in the connect handler so the kit never enters the server bundle).
- Persist the connected address in `localStorage` under `apstar.address`; on load, call `StellarWalletsKit.getAddress()`
  and fall back to disconnected if the wallet refuses (the kit keeps its own session).
- Handle `KitEventType.DISCONNECT` and `STATE_UPDATED` to keep the UI honest.
- Never cache a signature; never store an XDR beyond the pending dialog.

---

## 4. Transaction pipeline (the most important code in the app)

Every value-moving action uses one pipeline, in `lib/chain/tx.ts`:

```ts
export type Action = {
  label: string;                        // "Open repo"
  contractId: string;
  method: string;
  args: xdr.ScVal[];
  address: string;                      // acting wallet (source account)
};

export async function runAction(action: Action, opts?: { coSigners?: string[] }) {
  ensureKit();
  const account = await server.getAccount(action.address);           // RPC
  const contract = new Contract(action.contractId);
  const tx = new TransactionBuilder(account, {
    fee: await inclusionFee(),                                       // p90 capped, doc 08 of CLI
    networkPassphrase: NETWORKS.TESTNET,
  })
    .addOperation(contract.call(action.method, ...action.args))
    .setTimeout(60)
    .build();

  const prepared = await server.prepareTransaction(tx);              // simulate + footprint + resources
  const { signedTxXdr } = await StellarWalletsKit.signTransaction(
    prepared.toXDR(),
    { address: action.address, networkPassphrase: NETWORKS.TESTNET },
  );

  const sent = await server.sendTransaction(
    TransactionBuilder.fromXDR(signedTxXdr, NETWORKS.TESTNET),
  );
  if (sent.status !== "PENDING") throw mapSendError(sent);

  const final = await pollTransaction(sent.hash, { timeoutMs: 60_000, intervalMs: 1_000 });
  if (final.status !== "SUCCESS") throw mapTxError(final);
  return { hash: sent.hash, ledger: final.ledger, result: final.returnValue };
}
```

Requirements:

1. **Simulate first.** `prepareTransaction` doubles as the preflight; if it fails, show the decoded contract error
   (doc 02 §9) and do not prompt the wallet.
2. **Show the simulation summary** before signing (see the confirm dialog §7.3).
3. **One wallet prompt per action** for all P0 flows (source-account authorization). `roll` is the only two-signature
   flow — see §9.
4. **Poll until terminal.** `NOT_FOUND` is not a failure; time out at 60 s with a hash and a "check explorer" link.
5. **Idempotent UI:** disable the button while pending; keep the hash visible; never submit twice.
6. **Refresh:** invalidate `book`, `trades`, `trade:<id>`, `stats`; the indexer catches up within a minute, but the UI
   also reads the trade live.
7. **Explorer link:** `https://stellar.expert/explorer/testnet/tx/<hash>`.

`pollTransaction` maps: `SUCCESS → ok`, `FAILED → error with resultXdr`, `NOT_FOUND → retry`, timeout → `PENDING`.

---

## 5. Screens

### 5.1 Landing `/`

Purpose: explain repo in 20 seconds and send the judge to the desk.

Sections (top to bottom):

1. **Hero** — H1 `Finance the Treasuries you already hold.` Sub: "Apstar is the compliance-aware repo desk for tokenized
   Treasuries on Stellar. Borrow USDC against the funds you already hold, keep the yield, settle in five seconds."
   CTAs: `Open the desk →` (primary), `Watch the 3-minute demo` (secondary, video link). Small print: "Testnet demo.
   Unaudited. TBILL/TUSDC are demo instruments."
2. **Live strip** — three stats from `/api/stats` with fallback: "Open principal", "Trades settled", "Avg rate". If the
   API fails, show dashes and a "data unavailable" tooltip; never fake values.
3. **The gap** — `$6B+ tokenized RWAs on Stellar · ~0.1% put to work` with a one-line explanation and the citation
   footnote (doc 15).
4. **How it works** — three cards: `Post an offer` → `Open atomically` → `Close, roll or close out`, each with a small
   diagram.
5. **Repo vs pool** — the comparison table from `00 §5.1` (6 rows, not 9; smaller screens scroll).
6. **Compliance is native** — three bullets: issuer allowlist, `authorized()` read by the desk, hold instead of trap.
7. **Proof** — a card with three real tx links (open, margin call, default) and a `Verify all evidence →` button.
8. **Built on Stellar** — chips: Soroban · SAC issuer controls · SEP-40 · Atomic DvP · Protocol 30.
9. **FAQ** — 5 objections (doc 00 §11) as an accordion.
10. **Footer** — docs, GitHub, MIT, limitations.

No wallet required, no modal on load, no autoplay video.

### 5.2 Desk `/desk`

Layout: header row (title, "Post offer" primary, filter bar), stats row (4 tiles), offer table.

**Stats tiles:** Open principal (sum remaining), Weighted average rate, Open offers, Your open offers.
**Filters:** collateral (TBILL), term bucket (`≤1d`, `1–7d`, `7–30d`, `>30d`), sort (rate, size, expiry). Filter state in
the URL.

**Table columns:**

| Column | Content |
| --- | --- |
| Rate | `5.25% APR` bold; `actual/360` subtle |
| Term | `7 days` + maturity preview |
| Haircut | `2.00%` + "102.00 collateral per 100" tooltip |
| Available | `100,000.00 TUSDC` of `100,000.00` (bar if partially filled) |
| Collateral | `TBILL` + NAV `1.0000` + age chip (`fresh`/`stale`) |
| Maker | truncated address + role label |
| Expires | countdown (`in 23h 14m`), red if < 1h |
| Action | `Open repo` (borrower) or `Cancel` (if you are the maker) |

Row click opens the offer drawer with full terms and the same CTA. Empty state: "No open offers. Post the first one." +
"Post offer". Loading: 5 skeleton rows. Error: inline card with retry.

**Post offer dialog** (right-side sheet on desktop, full-screen on mobile):

| Field | Input | Default | Validation |
| --- | --- | --- | --- |
| Cash asset | select (TUSDC) | TUSDC | enabled only |
| Collateral | select (TBILL) | TBILL | enabled only |
| Principal | amount | 100,000 | ≥ min principal; ≤ balance |
| Min fill | amount | 1,000 | ≤ principal |
| Rate | percent input (bps under the hood) | 5.25 | 0–100%, 2 decimals max → convert to bps |
| Haircut | percent | 2.00 | ≤ registry max |
| Term | presets 1h / 1d / 7d / 30d + custom | 7d | 60s–365d |
| Expiry | datetime | +24h | future |

Footer: "Escrows **100,000.00 TUSDC** in the desk contract when you sign." + `Review & sign` → confirm dialog.
Success: toast with hash + "View in explorer", close, refetch.

**Open repo dialog:**

Inputs: principal (≤ remaining, ≥ min fill). Read-only summary computed from live `nav` + offer:
`Collateral required ≈ 102,000.0000000 TBILL`, `Interest at maturity ≈ 102.0833333 TUSDC (7 days)`,
`Total repayment ≈ 100,102.0833333 TUSDC`, `Maintenance threshold 101%`, `Liquidation none — close-out at NAV`.
Then `Simulate & sign`. If `nav.stale`, the CTA is disabled with "NAV is 38h old; the issuer must publish a fresh NAV".

Simulation failure copy examples: `StalePrice` → "NAV is stale…", `CounterpartyNotAuthorized` → "The issuer has not
authorized… Open the issuer console →", `OfferExpired` → "This offer expired. Refresh the book."

### 5.3 Blotter `/blotter`

Wallet-scoped. Tabs: **All · As borrower · As lender · Needs action**. Needs action = `MarginCalled`, or
`can_claim_default`, or `holds.length > 0`.

Table/cards:

| Column | Content |
| --- | --- |
| Trade | `#1` + status badge |
| Side | Borrow / Lend |
| Principal | amount + rate |
| Collateral | amount + current value |
| Ratio | `101.0%` vs `min 101.0%` with a mini gauge; amber if within 1%, red if below |
| Accrued interest | from quote if available, else "as of ledger N" |
| Maturity | countdown / "matured 2m ago" |
| Next action | `Close`, `Top up`, `Margin call`, `Claim`, or `—` |

Empty state: "No positions yet. Take an offer on the desk." Error: retry card. `Needs action` tab has a red dot count.

### 5.4 Trade detail `/trades/[id]`

Two-column on desktop (main 2/3, action panel 1/3).

**Header:** `Repo #1` · status badge · `Borrower ↔ Lender` with labels · explorer link to the open tx.
**Metrics grid (6):** Principal, Accrued interest (refreshed from `quote()` every 3 s — never interpolated in the browser), Debt, Collateral, Collateral value,
Ratio (gauge with maintenance threshold marker).
**Charts:** NAV history (from `/api/nav`) with `nav_open` marker; rate/term summary. No candlesticks.
**Details table:** cash token, collateral token, rate, haircut, maintenance, open ts, maturity, margin deadline, interest
paid, fee paid, holds (each with beneficiary/fallback/timeout and a `Release` button).
**Event timeline:** every event for the trade, newest first, with kind, ledger, relative time, tx link, and a decoded
payload disclosure (collapsed by default).

**Action panel** (gated strictly by `quote.can*`):

| Action | Shown when | Dialog content |
| --- | --- | --- |
| **Close repo** | `canClose` | Repay principal + accrued interest; fee split; "You receive X TBILL" |
| **Top up** | `canTopUp` | Pre-filled `topUpNeeded` (rounded up); shows resulting ratio |
| **Margin call** | `canMarginCall` | "Collateral ratio 98.92% < required 101.00%; set a 1h deadline" |
| **Roll** | `canRoll` | New rate + new term; interest due now in cash; requires lender co-sign |
| **Claim default** | `canClaimDefault` | Payout split preview (lender collateral, borrower excess, shortfall) |
| **Release hold** | `holds.length > 0` | "Recipient authorized? Release now" / "Timeout in 29d 23h" |

Disabled states carry a reason (`title` + inline text). The panel shows "Connect as the borrower/lender to act" when the
connected address is not a party.

### 5.5 Issuer `/issuer`

Specified functionally in `05 §6`. Visual structure:

```
┌ Testnet transfer agent (demo) ──────────────────────────────── [Refresh] ┐
│ Issuer G...   Flags: Required ✓ Revocable ✓ Clawback ✓                    │
│ TBILL SAC C...   Supply 620,000   Desk balance 0                          │
├──────────────────────────────────────────────────────────────────────────┤
│ NAV   1.0000 (14 dec)   age 4s   [Publish NAV]  [Shock to 0.97]           │
├──────────────────────────────────────────────────────────────────────────┤
│ Counterparties                                                            │
│ Label        Address        Type  Authorized  Balance   Action            │
│ Desk         C...           C     ✓           0         [Deauthorize]     │
│ Borrower     G...           G     ✓           500,000   [Deauthorize]     │
│ Lender       G...           G     ✓           100,000   [Deauthorize]     │
├──────────────────────────────────────────────────────────────────────────┤
│ Compliance scenes:  [Deauthorize borrower]  [Re-authorize]  [Release]     │
└──────────────────────────────────────────────────────────────────────────┘
```

`Publish NAV` opens a small form: price (decimal, 4 dp), timestamp (now, read-only), warning if the move > 10%:
"This is a NAV shock. Open trades may be margin-called." The action is labelled "Demo feed — testnet only".

If the connected wallet is not the issuer: whole page read-only with "Connect the issuer wallet to change anything".

### 5.6 Transparency `/transparency`

Two panels:

1. **Apstar demo feed (testnet)** — NAV history chart, latest price, age, source, publisher, and a table of the last 20
   points from `/api/nav`, each with a tx link.
2. **Real markets (mainnet, display-only)** — cards for USDY / deJTRSY (and others if configured) read server-side from a
   real SEP-40 feed. Each card: symbol, price, timestamp, age, provider, and a link to the source. If unavailable:
   "Mainnet feed unavailable" with the attempted address and error, **no placeholder numbers**. A note explains that
   production would register these feeds on the desk.

Also: a short explainer "Why a demo feed?" with a link to doc 04.

### 5.7 Verify `/verify`

Sections:

1. **Header** — "Every claim here is checked against the chain." Last check time + `Re-check` button.
2. **Contracts** — alias, address (copy), wasm hash (copy), deploy tx, `matches ✓`. Explorer links.
3. **Evidence** — table of every key (setup, nav, offer, open, margin, top-up, close, roll, default, hold), tx hash,
   ledger, status, description. Failed rows red with the RPC error.
4. **Reproduce** — three commands (`pnpm install && pnpm dev`, `./scripts/run-demo.sh`, `pnpm verify`) with copy
   buttons, plus the pinned toolchain block.
5. **Tests & CI** — test count, clippy status, CI badge, link to the workflow run.
6. **Honest limitations** — the four bullets from the README.

No wallet required. The re-check calls `/api/verify?refresh=1` and shows a spinner per row.

---

## 6. Component inventory

```
components/
├── ui/                     # primitives copied/adapted from dashboard/ (button, card, dialog, input, ...)
├── layout/{app-shell,sidebar,topbar,freshness-banner,network-badge}.tsx
├── wallet/{wallet-provider,wallet-button,role-chip}.tsx
├── common/{amount,address,hash-link,status-badge,countdown,empty-state,error-card,skeleton-table,copy-button}.tsx
├── desk/{offer-table,offer-row,offer-filters,post-offer-sheet,open-repo-dialog,book-stats}.tsx
├── trade/{trade-metrics,ratio-gauge,nav-chart,event-timeline,action-panel,close-dialog,top-up-dialog,
│            margin-call-dialog,roll-dialog,claim-dialog,hold-card}.tsx
├── issuer/{issuer-header,counterparty-table,authorize-dialog,nav-publisher}.tsx
├── verify/{contract-card,evidence-table,reproduce-card}.tsx
└── marketing/{hero,stats-strip,how-it-works,comparison-table,compliance-strip,proof-strip,faq,footer}.tsx
```

Rules:

- `components/ui/*` are presentational and have no chain imports.
- Domain components receive data + callbacks; they do not fetch (except a few client hooks explicitly listed).
- All amount rendering goes through `<Amount value="1000000000000" decimals={7} symbol="TUSDC" />`, which uses
  `Intl.NumberFormat` with maximum 7 fraction digits and a monospace tabular style.
- All addresses go through `<Address value="G..." chars={4} label="Borrower" />` with copy + explorer.
- Status badges always include **text**, not just colour (accessibility).

---

## 7. Dialogs and confirmation UX

### 7.1 Structure

Every action dialog has: title, one-line explanation, a summary table (label → value), a risk/footnote line, and two
buttons (`Cancel`, `Sign & submit`). While pending: button shows a spinner, dialog cannot close by clicking outside, the
tx hash appears once sent.

### 7.2 Copy examples

| Action | Title | Summary lines |
| --- | --- | --- |
| Open | "Open a 7-day repo" | Collateral in `102,000.0000000 TBILL` · Cash out `100,000.0000000 TUSDC` · Rate `5.25% APR` · Maturity `28 Dec 2026 14:02 UTC` |
| Close | "Repay and release collateral" | Principal `100,000.0000000 TUSDC` · Interest `14.5833333 TUSDC` (1 day min) · Desk fee `1.4583333 TUSDC` · Collateral back `102,000.0000000 TBILL` (before any top-up) |
| Margin call | "Call for more collateral" | Current ratio `98.92%` · Required `101.00%` · Deadline `1 hour` |
| Top up | "Top up collateral" | Amount `2,138.8960482 TBILL` · New ratio `~101.00%` |
| Roll | "Roll the repo" | Interest due now `14.5833333 TUSDC` (1 day) · New rate `5.50%` · New maturity `+7 days` · Requires lender signature |
| Claim | "Close out the repo" | You receive `103,107.8178694 TBILL` · Borrower receives `1,031.0781788 TBILL` · Shortfall `0.0000000 TUSDC` |

### 7.3 Simulation summary

`prepareTransaction` returns the assembled transaction; before signing, show:

- The function name and contract (truncated, with copy).
- The summary lines from the dialog (computed via `quote()` + documented math; marked "simulated").
- A disclosure: "This is a testnet transaction. Fees are paid in testnet XLM."

Do not attempt to parse the XDR for arbitrary deltas in v1; the numbers come from `quote()`/offer math, and the actual
result is verified from events after submission (timeline + balances refresh).

---

## 8. Wallet capability handling

| Capability | Needed for | Detection | Fallback |
| --- | --- | --- | --- |
| `signTransaction` | everything | kit always exposes it | — |
| `signAuthEntry` | `roll` (lender co-sign) | call and catch rejection | "Lender must use a wallet that supports auth-entry signing (Varial/Freighter). Or run `scripts/roll.sh`." |
| Network switch | all signing | `StellarWalletsKit.getNetwork()` | Banner with instructions; block signing |
| Multiple accounts | role switching | user action | Disconnect/reconnect |

`roll` flow with two signers:

1. Borrower (source) builds and prepares the transaction.
2. Extract the unsigned auth entry for the lender from the prepared transaction.
3. Lender signs it (`StellarWalletsKit.signAuthEntry(preimageXdr)`) — in the demo this is the same browser, so the lender
   switches wallets; in production it would be a co-sign link/QR (P2).
4. Apply the signature (`authorizeEntry` from `@stellar/stellar-sdk`) and have the borrower sign the envelope.
5. Submit.

If any step fails, no funds move. The UI explains who must sign next at every step. The scripted fallback is acceptable
for the video.

> Helper names around auth entries have shifted across SDK 17 point releases. AP-042 spikes this against the exact
> pinned version and records the working snippet here before the UI depends on it.

---

## 9. Error handling

| Situation | UI |
| --- | --- |
| Wallet not installed | "No compatible wallet detected. Install Varial/Freighter." + link |
| User rejects | Toast "Signature rejected. Nothing changed." (neutral, not an error) |
| Simulation error with contract code | Map via doc 02 §9; show code in a details disclosure |
| Tx FAILED | "Transaction failed on-chain" + hash + explorer + copy of result XDR |
| RPC timeout | "Network is slow. Your transaction may still land." + hash + explorer |
| Wrong network | Red banner, actions disabled |
| Stale NAV | Amber inline notice with age + "Issuer console" link (if issuer) |
| Indexer stale | Amber banner "Data as of ledger N" + Refresh |
| API 5xx | Error card with retry, page still renders shell |
| 404 trade | "Trade not found" + link to blotter |

All errors are announced via `aria-live="polite"`; destructive/serious ones use `role="alert"`.

---

## 10. Accessibility and responsiveness

- WCAG 2.1 AA: body text ≥ 4.5:1, large text ≥ 3:1 (tokens in doc 08 are checked).
- Visible focus ring (`focus-visible:ring-2 ring-sky-400 ring-offset-2 ring-offset-slate-950`) on every interactive
  element; never remove outlines.
- Dialogs use Radix primitives: focus trap, Escape to close (except pending), return focus.
- Tables have `<caption class="sr-only">`, `scope="col"`, and sortable headers announce `aria-sort`.
- Countdowns are `aria-hidden` visual sugar; the textual maturity timestamp is in the DOM.
- Charts have an accessible table alternative (`<details>` with the data).
- `prefers-reduced-motion`: disable framer-motion transforms and the NAV pulse.
- Mobile: tables become stacked cards; filter bar becomes a sheet; action panel becomes a sticky bottom bar on trade
  detail. Minimum tap target 44×44 px.

---

## 11. Performance budgets

| Metric | Budget | How |
| --- | --- | --- |
| LCP (desk, desktop) | < 2.5 s | server-rendered shell, no wallet JS on first paint |
| Client JS (desk route) | < 250 KB gzip | dynamic import wallet kit + charts |
| API latency p95 | < 400 ms | indexes, single query per route, cache headers |
| Re-render on poll | ≤ 4/s | React Query `refetchInterval` 5 s for book, 3 s for quote |
| Fonts | 2 weights max | `geist` package: `GeistSans` + `GeistMono` (self-hosted, no network fetch) |

Implementation notes: `export const dynamic = "force-dynamic"` for wallet-scoped pages; cache server fetches with
`next: { revalidate: 10 }` where appropriate; charts imported with `next/dynamic` and `ssr: false`; icons imported
individually.

---

## 12. Copy deck (source strings)

Create `lib/copy.ts` and import; do not scatter literals.

```ts
export const copy = {
  connect: "Connect wallet",
  disconnect: "Disconnect",
  postOffer: "Post offer",
  openRepo: "Open repo",
  closeRepo: "Close repo",
  topUp: "Top up",
  marginCall: "Margin call",
  roll: "Roll",
  claimDefault: "Claim default",
  releaseHold: "Release hold",
  testnetNotice: "Testnet demo. Contracts are unaudited.",
  instrumentNotice: "TBILL and TUSDC are demo instruments, not real fund shares or USDC.",
  emptyBook: "No open offers yet. Post the first one.",
  emptyBlotter: "No positions yet. Take an offer on the desk.",
  staleNav: (age: string) => `NAV is ${age} old. A fresh NAV is required before opening new risk.`,
  unauthorized: "The issuer has not authorized this address for the collateral.",
  noWallet: "No compatible wallet detected.",
  rejected: "Signature rejected. Nothing changed.",
} as const;
```

Tone: short, factual, no exclamation marks, no emoji, no "oops".

---

## 13. Testing hooks

- `data-testid` conventions: `desk-offer-row-{id}`, `desk-open-{id}`, `dialog-confirm`, `dialog-cancel`,
  `trade-status`, `action-{close|topup|margin|roll|claim|release}`, `issuer-authorize-{address}`,
  `verify-row-{key}`.
- Playwright smoke (doc 09) signs nothing; it uses a mocked wallet (`window.__APSTAR_TEST_WALLET__`) only in `test` env.
- Storybook is **not** required; visual QA uses screenshots in `evidence/screens/`.

---

## 14. Definition of done for the frontend

- [ ] All seven routes render in production build with real data.
- [ ] Wallet connect, post, open, close, margin call, top up and claim work in Chrome + Varial/Freighter on testnet.
- [ ] Every action shows a confirm dialog with amounts and the resulting tx hash.
- [ ] Stale/unauthorized/expired/paused states render with the specified copy and disabled CTAs.
- [ ] Empty, loading and error states exist for every table and panel.
- [ ] Mobile layout is usable at 390×844 (no horizontal scroll, actions reachable).
- [ ] Keyboard-only walkthrough of desk → open → trade detail → close succeeds.
- [ ] No `console.log` of secrets, no `any` in chain code, no amount parsed with `parseFloat`.
- [ ] Lighthouse desktop performance ≥ 90 on `/` and `/desk`; accessibility ≥ 95.
