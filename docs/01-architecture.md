# 01 · Architecture

**Status:** ✅ frozen · **Owner:** tech lead · **Depends on:** `02-repo-mechanics.md`

This document defines the system shape, the trust boundaries, the repository layout, the exact stack and the runtime
flows. Anything not specified here is an implementation detail; anything specified here is a constraint.

---

## 1. System context

```
                          ┌──────────────────────────────────────────────┐
                          │  Actor: Issuer / Transfer Agent              │
                          │  authorizes addresses, publishes NAV         │
                          └───────────────┬──────────────────────────────┘
                                          │ wallet signature
┌───────────────────────┐       ┌─────────▼───────────┐       ┌───────────────────────┐
│ Actor: Lender         │       │                     │       │ Actor: Borrower       │
│ posts / cancels offer │◀─────▶│   Apstar web app    │◀─────▶│ opens / closes / tops │
└───────────┬───────────┘       │   (Next.js 16)      │       └───────────┬───────────┘
            │                   └───────┬─────────────┘                   │
            │ wallet                    │ server-side reads                │ wallet
            │ signature                 │ (no keys)                        │ signature
            ▼                           ▼                                  ▼
┌───────────────────────────────────────────────────────────────────────────────────────┐
│                        Stellar testnet (Protocol 30, ~5s ledgers)                     │
│                                                                                       │
│  apstar_desk (Soroban)  ── SEP-40 ──▶ apstar_oracle ──(prod)──▶ Reflector / RedStone   │
│        │                                                                              │
│        ├── SEP-41 transfer ──▶ TBILL SAC (AUTH_REQUIRED | REVOCABLE | CLAWBACK)        │
│        ├── SEP-41 transfer ──▶ TUSDC SAC (test dollar)                                │
│        └── StellarAssetClient.authorized(addr)                                        │
└───────────────────────────────▲───────────────────────────────────────────────────────┘
                                │ getEvents (read-only, cursor)
                    ┌───────────┴────────────┐
                    │ Indexer worker         │──── upsert ───▶ Postgres (Neon/Supabase)
                    │ (Next route + cron)    │                 offers · trades · events ·
                    └───────────┬────────────┘                 nav_prices · cursor · evidence
                                │ read models
                    ┌───────────▼────────────┐
                    │ Next.js route handlers │  /api/book /api/trades /api/nav /api/verify
                    └────────────────────────┘
```

**One rule that shapes everything:** the backend is **read-only on-chain**. It never holds a key that can move user
funds, authorize a counterparty, or publish a NAV. All state changes originate in a user's wallet; the indexer observes
them afterwards. This is both a security property and the answer to "why should I trust your server?".

---

## 2. Components

| Component | Language / runtime | Responsibility | Never does |
| --- | --- | --- | --- |
| `apstar_desk` | Rust → wasm (soroban-sdk 30) | Custody of escrowed cash and posted collateral; offer book; atomic DvP; interest/haircut math; margin/roll/close/default; compliance reads and holds; events | Call external mutable contracts other than the two SEP-41 tokens and the registered oracle; trust a caller-supplied price |
| `apstar_oracle` | Rust → wasm | SEP-40 feed: `base/assets/decimals/resolution/price/prices/lastprice`; bounded history; admin `set_price` | Compute a market price, or read other oracles |
| TBILL SAC | Built-in Stellar Asset Contract | Collateral token with issuer flags; authorization state is the compliance source of truth | — |
| TUSDC SAC | Built-in SAC | Cash leg; labelled test dollar (1:1 demo value) | — |
| Web app | Next.js 16 / React 19 / Tailwind 4 | Screens, wallet connection, transaction assembly + simulation + signing, server-side reads, API | Hold user keys; sign for users; fabricate on-chain data |
| Indexer | TypeScript worker in `dashboard` | Poll RPC `getEvents`, decode, upsert read models, persist cursor, backfill | Write to chain; mutate business state independently of events |
| Verify service | Next.js route + script | Re-read evidence tx hashes and contract wasm hashes from RPC; report drift | Trust a cached "verified" flag without re-checking |
| Scripts | Bash + TypeScript | Issue assets, set flags, deploy, e2e lifecycle, evidence generation, bindings | Run in production |

### 2.1 Why the backend exists at all

Soroban RPC can read contract state, but it cannot answer "list every open offer" or "show this trade's event timeline"
without an indexer: Soroban has no `eth_getLogs`-style query by contract plus topic across history that is cheap enough
for page loads, and `getEvents` requires ledger ranges and cursors. The database is a **derived cache**, never the
source of truth. Every row carries the `tx_hash` / `ledger` that produced it. If the DB is wiped, the indexer rebuilds
from `start_ledger`.

---

## 3. Trust boundaries

| Boundary | Trust assumption | Enforcement |
| --- | --- | --- |
| Wallet → web app | The wallet is the only signer; the app may be malicious | Every transaction is simulated and shown to the user before signing; contract enforces auth and limits regardless of UI |
| Web app → RPC | RPC responses may be stale or wrong | All balances/NAV used for *decisions* are read on-chain by the contract; UI reads are advisory and labelled with ledger |
| Web app → Postgres | Read model may lag | Every list shows "as of ledger N"; trade actions re-read `quote()` on-chain before enabling |
| Desk ↔ oracle | The oracle address is registered by the desk admin; its prices may be stale | `max_nav_age_secs` staleness guard; fail closed; price must be > 0 |
| Desk ↔ collateral token | A malicious/SAC-like token may revert or lie | Only registered collateral; `try_authorized` is fail-open for non-SAC (documented), transfer failure aborts the whole tx |
| Issuer → desk | Issuer may deauthorize anyone at any time | Hold state, release path, 30-day fallback to original owner |
| Admin → contract | Admin can register collateral, pause new risk, upgrade | Admin cannot move user principal or collateral; no admin withdrawal function exists (by design) |
| CI → repo | Build must be reproducible | Pinned toolchain, committed lockfiles, committed wasm hash in README |

**Explicit non-goal:** the desk is not a custodian in the legal sense. During an open trade the contract holds title to
the collateral, exactly as a repo counterparty would; there is no admin key that can seize it.

---

## 4. Repository layout (target)

The current repo contains research and a UI reference. Implementation **adds** these directories; it does not rewrite
the research app.

```
Apstar/
├── Cargo.toml                     # workspace: contracts/*
├── rust-toolchain.toml            # pin stable + wasm32v1-none
├── rustfmt.toml
├── package.json                   # pnpm workspace root
├── pnpm-workspace.yaml
├── turbo.json                     # optional; or plain pnpm scripts
├── .github/workflows/ci.yml
├── LICENSE                        # MIT
├── README.md
├── AGENTS.md
│
├── contracts/
│   ├── apstar-desk/
│   │   ├── Cargo.toml
│   │   ├── src/lib.rs             # entrypoints
│   │   ├── src/types.rs           # Config, Offer, Trade, enums, events
│   │   ├── src/math.rs            # mul_div, interest, collateral, ratio
│   │   ├── src/storage.rs         # keys, TTL, get/set helpers
│   │   ├── src/errors.rs
│   │   ├── src/test.rs            # 30+ tests
│   │   └── src/test_hold.rs
│   ├── apstar-oracle/
│   │   ├── src/lib.rs
│   │   ├── src/types.rs
│   │   └── src/test.rs
│   └── mock-collateral/           # optional: contract token with authorized()
│       └── src/lib.rs
│
├── packages/
│   ├── bindings/                  # `stellar contract bindings typescript` output (committed)
│   ├── shared/                    # zod schemas, types, formatting, constants
│   └── config/                    # network config + asset registry + deployment loader
│
├── dashboard/
│   ├── app/
│   │   ├── (marketing)/page.tsx        # landing
│   │   ├── desk/page.tsx
│   │   ├── blotter/page.tsx
│   │   ├── trades/[id]/page.tsx
│   │   ├── issuer/page.tsx
│   │   ├── transparency/page.tsx
│   │   ├── verify/page.tsx
│   │   └── api/{book,trades,nav,stats,verify,health,indexer}/route.ts
│   ├── components/                     # ui/* primitives + domain components
│   ├── lib/{chain,wallet,api,format,config,db}/
│   ├── db/{schema.ts,migrations/}
│   ├── scripts/{indexer.ts,verify.ts,seed-demo.ts}
│   └── public/
│
├── scripts/
│   ├── deploy-testnet.sh
│   ├── issue-assets.ts
│   ├── setup-issuer.ts
│   ├── run-demo.sh
│   └── verify-evidence.ts
│
├── deployments/
│   └── testnet.json               # committed: contract IDs, wasm hashes, assets, roles, ledger
├── evidence/
│   ├── evidence.json              # committed: every demo tx hash + purpose
│   └── screens/                   # screenshots used in README/BUIDL
│
├── docs/                          # this specification
├── dashboard/                     # UI reference (input, do not modify)
└── stellar-hackathon-project-research/   # research app (input, do not modify)
```

### 4.1 Package boundaries

- `packages/bindings` is generated only. Do not hand-edit. Regenerate on every contract interface change and commit
  the result so judges can diff interface ↔ app.
- `packages/shared` owns zod schemas and pure formatting/math helpers (used by both server and client). No React, no
  DB imports.
- `packages/config` owns network passphrase, RPC/Horizon URLs, deployment JSON parsing, asset registry type. Reads
  `deployments/testnet.json` at build time; no network calls.
- `dashboard/lib/db` is server-only. Importing it from a client component is a build error by convention (add
  `server-only`).

---

## 5. Stack (pinned)

### 5.1 Contracts

| Item | Version | Notes |
| --- | --- | --- |
| Rust | stable, pinned in `rust-toolchain.toml` | Target `wasm32v1-none` (required by CLI 30) |
| `soroban-sdk` | `30.1.0` | Release tag `v30.1.0`, published 2026-12-18. Use `features = ["testutils"]` in `dev-dependencies` |
| Stellar CLI | `≥ 30.0.1` | Build, deploy, invoke, bindings |
| Rust SDK target | `wasm32v1-none` | `rustup target add wasm32v1-none` |

```toml
# workspace Cargo.toml (excerpt)
[workspace]
resolver = "2"
members = ["contracts/apstar-desk", "contracts/apstar-oracle", "contracts/mock-collateral"]

[workspace.dependencies]
soroban-sdk = "30.1.0"

[profile.release]
opt-level = "z"
lto = true
codegen-units = 1
panic = "abort"
strip = "symbols"
```

### 5.2 Web, API, tooling

| Item | Version | Why this version |
| --- | --- | --- |
| Node | ≥ 22.12 (use 22.x LTS in CI) | Next 16 requirement |
| pnpm | 10.x | Deterministic workspace |
| Next.js | 16.5.x | App Router, route handlers, server components |
| React | 19.x (matches Next 16 peer) | — |
| TypeScript | 5.9.x | `strict: true` |
| Tailwind CSS | 4.3.x with `@tailwindcss/postcss` | Tokens re-implemented from doc 08; dashboard components ported selectively |
| `@stellar/stellar-sdk` | 17.5.x | `rpc.Server`, `Contract`, `scValToNative`, `authorizeEntry` |
| `@creit.tech/stellar-wallets-kit` | **2.8.0 (pinned exact)** | V2 API is stable; V3 is `3.0.0-beta.2` and MUST NOT be used during the hackathon |
| `@tanstack/react-query` | 5.x | Polling + mutations + optimistic refresh |
| `recharts` | 3.x | Rate curve + NAV chart |
| `framer-motion` | 12.x | Landing + dialog transitions (respect `prefers-reduced-motion`) |
| `lucide-react` | latest | Icons |
| `sonner` | 2.x | Toasts |
| `zod` | 4.x | API + form validation |
| `drizzle-orm` / `drizzle-kit` | 0.45.x / 0.31.x | Schema + migrations |
| `pg` | 8.20.x | Postgres driver |
| `vitest` | latest | Unit tests |
| `@playwright/test` | latest | Smoke e2e |
| Postgres | 16+ | Neon / Supabase / Vercel Postgres / local docker |

**Lockfile rule:** `pnpm-lock.yaml` and `Cargo.lock` are committed. No `^` ranges in `dashboard/package.json` for
`next`, `react`, `@stellar/stellar-sdk`, or the wallets kit — pin exact versions for reproducibility.

### 5.3 Services

| Service | Provider | Notes |
| --- | --- | --- |
| Web + API | Vercel | Node runtime for route handlers; edge not used for chain calls |
| Database | Neon (free tier) | `DATABASE_URL` with `sslmode=require` |
| Indexer tick | Vercel Cron (`/api/indexer/run`) daily on Hobby (`* * * * *` on Pro), plus `POST /api/indexer/sync` after wallet actions + GitHub Actions fallback | Idempotent; cron protected by `CRON_SECRET`, sync rate-limited |
| RPC | `https://soroban-testnet.stellar.org` | Fallback list in config; request timeout 10s |
| Horizon (classic ops / issuer flags) | `https://horizon-testnet.stellar.org` | For `setOptions` flag txs and balances |
| Explorer links | `https://stellar.expert/explorer/testnet/tx/{hash}` | Used everywhere a hash appears |

---

## 6. Runtime flows

### 6.1 Connect + post an offer

```mermaid
sequenceDiagram
    autonumber
    actor L as Lender
    participant W as Web app
    participant K as Wallets Kit
    participant R as Soroban RPC
    participant D as apstar_desk
    participant I as Indexer
    L->>W: Click "Connect wallet"
    W->>K: authModal()
    K-->>W: address (G...)
    L->>W: Fill offer (100,000 TUSDC, 5.25%, 2% haircut, 7d)
    W->>R: simulate post_offer(...)
    R-->>W: footprint, fee, balance deltas
    W->>L: Show confirm dialog (escrow moves to desk)
    L->>K: sign prepared XDR
    W->>R: sendTransaction
    R-->>W: hash (PENDING)
    W->>R: poll getTransaction
    R-->>W: SUCCESS + return offer_id
    W->>L: Toast + link to stellar.expert
    Note over I: ≤60s later: getEvents → upsert offer
```

### 6.2 Atomic open (the core claim)

```mermaid
sequenceDiagram
    autonumber
    actor B as Borrower
    participant W as Web app
    participant R as Soroban RPC
    participant D as apstar_desk
    participant O as apstar_oracle
    participant T as TBILL SAC
    participant C as TUSDC SAC
    B->>W: Hit offer with principal 100,000
    W->>R: simulate open(borrower, offer_id, principal)
    R->>D: (simulation) open
    D->>O: lastprice(TBILL)
    O-->>D: 1.0000 @ ts (fresh)
    D->>T: authorized(borrower) / authorized(desk)
    D->>T: transfer(borrower → desk, 102,000)
    D->>C: transfer(desk → borrower, 100,000)
    D-->>R: trade_id = 1 + events
    R-->>W: simulation result: 2 transfers, 1 trade_opened
    W->>B: Show "you give 102,000 TBILL, you receive 100,000 TUSDC"
    B->>W: Sign prepared XDR
    W->>R: sendTransaction
    R-->>W: hash (PENDING)
    W->>R: poll getTransaction
    R-->>W: SUCCESS
    Note over R,D: One tx hash contains both legs. Partial states are impossible.
```

### 6.3 Margin call, top-up, close, default

```mermaid
stateDiagram-v2
    [*] --> Open: open() — atomic DvP
    Open --> MarginCalled: margin_call(lender) when collateral·NAV < debt·(1+maintenance)
    MarginCalled --> Open: top_up(borrower) restores ratio
    Open --> Closed: close(borrower) — repay principal+interest
    MarginCalled --> Closed: close(borrower) before deadline
    MarginCalled --> Defaulted: claim_default(lender) after margin deadline
    Open --> Closed: close() after maturity too (interest accrues until close)
    Open --> Defaulted: claim_default(lender) after maturity + grace
    Closed --> Hold: recipient deauthorized at delivery
    Defaulted --> Hold: recipient deauthorized at delivery
    Hold --> [*]: release_hold() when authorized, or fallback after 30d
    Closed --> [*]
    Defaulted --> [*]
```

### 6.4 Roll

`roll(borrower, lender, trade_id, new_rate_bps, new_term_secs)` requires **both** signatures in one invocation:

1. Accrued interest + desk fee are paid in cash (borrower → lender, borrower → fee recipient).
2. `maturity_ts = now + new_term_secs`, `rate_bps = new_rate_bps`, `last_accrual_ts = now`.
3. Collateral stays in the desk; the contract re-checks the margin ratio at the current NAV and **fails if unhealthy**
   (the borrower must `top_up` first).
4. Event `trade_rolled` carries old/new rate and maturity.

### 6.5 Compliance hold

On any delivery (close → borrower, default → lender, excess → borrower), the desk checks
`collateral.authorized(recipient)`. If unauthorized, the amount is recorded as a `Hold` on the trade (up to two: lender
close-out share and borrower excess) and the trade moves to a terminal status.

`release_hold(trade_id, index)` is **permissionless**:

- if the recipient is now authorized → transfer to recipient;
- else if `now ≥ hold.since + hold_timeout_secs` → transfer to `fallback` (the address that originally supplied the
  asset: borrower for collateral, desk for excess);
- else revert `HoldNotReady`.

No admin key is required at any point.

---

## 7. Read model and freshness

| Data | Source of truth | Read path | Freshness shown |
| --- | --- | --- | --- |
| Offer list | Desk storage + events | DB (`offers`) for list; on-chain `get_offer` before open | "as of ledger N" |
| Trade state | Desk storage | DB for list; on-chain `get_trade` + `quote` on detail/actions | Live badge + ledger |
| NAV | Oracle storage | On-chain `lastprice` for decision; DB `nav_prices` for history | Timestamp + age |
| Balances | Token contracts | RPC simulation / `balance()` | Ledger |
| Evidence | `evidence.json` + chain | `/api/verify` re-reads each hash | "checked N seconds ago" |
| Issuer authorization | SAC storage | On-chain `authorized()` via RPC read | Ledger |

**Rule:** the UI MUST NOT enable a value-moving action based solely on DB data. Before `open`, `close`, `top_up`,
`roll` or `claim_default`, the client simulates the transaction; the simulation is the pre-flight check.

---

## 8. Failure modes and degradation

| Failure | Symptom | Required behaviour |
| --- | --- | --- |
| RPC unavailable | Simulations fail | Banner "Network read unavailable — read-only"; disable actions; retry with backoff; keep DB views visible with last-known ledger |
| Indexer lag > 5 min | New offers/trades missing | Show stale badge; provide "Refresh from chain" that triggers `/api/indexer/run` (rate-limited) |
| Stale oracle price | `StalePrice` error | Disable "Open repo"; show price age and the max age; issuer can publish NAV |
| Insufficient collateral authorization | `CounterpartyNotAuthorized` | Explain exactly who must be authorized and link the issuer console |
| Wallet rejects signature | No tx | Toast "Signature rejected", no state change |
| Tx reverts | Error result XDR | Map contract error codes to human copy (`03 §9`), show code and offer a copyable detail |
| Duplicate submit | Double click | Disable button on submit; dedupe by tx hash in state |
| Postgres down | API 500 | Static pages and chain actions still work; API returns 503 with `Retry-After` |
| Vercel cron missed | Stale data | GitHub Actions fallback every 10 min hits the same idempotent endpoint |
| Oracle not registered | `CollateralNotEligible` | Admin action documented in runbook; UI shows "collateral not enabled" |

---

## 9. Environments

| Environment | Network | Chain data | DB | Purpose |
| --- | --- | --- | --- | --- |
| `local` | Testnet | Real testnet contracts | Local Postgres (docker) | Development |
| `preview` | Testnet | Same contracts as prod-demo | Neon branch | PR previews (optional) |
| `production` (hackathon) | Testnet | Final in-window deployment | Neon | Judging |
| `mainnet` | — | — | — | **Out of scope**; config exists but refuses to run without an audit flag |

### 9.1 Environment variables

| Variable | Scope | Example / notes |
| --- | --- | --- |
| `NEXT_PUBLIC_NETWORK` | client | `testnet` |
| `NEXT_PUBLIC_RPC_URL` | client | `https://soroban-testnet.stellar.org` |
| `NEXT_PUBLIC_HORIZON_URL` | client | `https://horizon-testnet.stellar.org` |
| `NEXT_PUBLIC_DESK_ID` | client | `<DESK_ID>` (also read from deployment JSON) |
| `NEXT_PUBLIC_ORACLE_ID` | client | `<ORACLE_ID>` |
| `NEXT_PUBLIC_TBILL_SAC` / `NEXT_PUBLIC_TUSDC_SAC` | client | SAC addresses |
| `NEXT_PUBLIC_TBILL_CODE` / `NEXT_PUBLIC_TUSDC_CODE` | client | `TBILL` / `TUSDC` |
| `NEXT_PUBLIC_ISSUER_ADDRESS` | client | demo transfer agent, labelled |
| `DATABASE_URL` | server | Postgres connection string (never `NEXT_PUBLIC_`) |
| `INDEXER_START_LEDGER` | server | deployment ledger minus 1 |
| `CRON_SECRET` | server | bearer token for `/api/indexer/run` |
| `REDSTONE_MAINNET_FEED` | server | SEP-40 feed contract used by the transparency page (verified at build time) |
| `EVIDENCE_PATH` | server/script | `../../evidence/evidence.json` |
| `DEMO_ISSUER_SECRET`, `DEMO_LENDER_SECRET`, `DEMO_BORROWER_SECRET` | **script only** | In `.env.local`, git-ignored; never used by the web app |

`.env.example` contains every key with empty or placeholder values. A CI check greps for `S...` secret patterns in
tracked files.

---

## 10. Cost and performance envelope

| Operation | Typical cost | Notes |
| --- | --- | --- |
| `post_offer` | 1 token transfer + 1 persistent write + TTL extend | Keep `~50 XLM` on demo accounts |
| `open` | 2 transfers + 1 oracle read + persistent writes | The most expensive call; still fractions of a cent |
| `close` / `top_up` | 1–2 transfers + writes | — |
| Indexer read | RPC `getEvents` per ledger range | Batch 1,000–10,000 ledgers; page 100 events |
| Page load | Server components + one API fetch | Target TTFB < 500 ms on Vercel |

**Budget:** 200 XLM on the deployer and 50 XLM per demo role for the whole hackathon. Friendbot funds these in seconds.
No paid infrastructure is required.

---

## 11. Architecture decisions (ADRs)

| ADR | Decision | Rationale | Consequence |
| --- | --- | --- | --- |
| 001 | Term repo, not another lending pool | Research: pooled RWA lending is crowded (Haircut, Beacon, Mercury, Navline) and structurally mismatched to daily NAV | Must explain repo vs lending in 30 seconds; more lifecycle code |
| 002 | Lender escrows cash on `post_offer` | Simpler than SEP-41 allowances; the offer is funded and provable on-chain | Capital locked until cancel/fill; partial fills need careful accounting |
| 003 | Own SEP-40 oracle for the demo | Deterministic NAV, shock demo, no external dependency during judging | Must be labelled a demo feed; production points at RedStone/Reflector |
| 004 | Constructor, not `init()` | Prevents initialization front-running; less state | Not upgradable via re-init (upgrade instead) |
| 005 | Zero server-side signing | Security story + no custody | Issuer/lender/borrower must each have a wallet in the demo |
| 006 | Postgres derived read model | Fast lists, timelines, history, charts | Extra moving part; mitigated by rebuild-from-ledger |
| 007 | Wallets Kit **2.8.0** | V3 is beta; hackathon reliability wins | Slightly older API; upgrade post-hackathon |
| 008 | New app with Tailwind 4 | Dashboard template is Tailwind 3; new app avoids migration risk | Design tokens are re-implemented (doc 08), components copied selectively |
| 009 | Compliance hold, not revert | A revert traps funds when a counterparty is deauthorized | Extra state + release function + tests |
| 010 | Roll settles interest in cash | Clean economics, visible cash flow in the demo, keeps debt principal stable | Borrower needs cash to roll; documented alternative (capitalize) is a P2 idea |
| 011 | `min_accrual_secs` instead of a min-term lock | Removes an ambiguous early-close rule; one parameter, easy to test | Lenders cannot enforce a lock-up; rate/term pricing carries that risk |
| 012 | Offer book on-chain, matching off-chain-free | No server matching, no key custody; borrower picks the offer | No RFQ negotiation; P2 |

---

## 12. What "done" looks like architecturally

- A judge can point at one transaction hash and see **both** legs of a repo open.
- A judge can deauthorize a borrower in the issuer console and watch the next delivery enter a hold, then release it.
- Stopping the indexer degrades lists but never blocks a value-moving action.
- Deleting the database and re-running the indexer reproduces the same book and blotter.
- No secret in the repo can move funds; no admin function can move a user's principal or collateral.
