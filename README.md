# Apstar

**The compliance-aware term repo desk for tokenized Treasuries on Stellar.**

Apstar lets a treasury borrow USDC against the tokenized T-bills and money-market funds it already holds —
instead of redeeming them. Cash and collateral move in one atomic transaction in ~5 seconds. Interest accrues
actual/360. The issuer's own transfer controls (`AUTH_REQUIRED`, `AUTH_REVOCABLE`, `AUTH_CLAWBACK_ENABLED`)
decide who may hold the collateral, so regulated fund tokens can be financed without a bespoke permission layer.

> Formerly **Apogee Repo** (working name used during research). The product, contracts, packages and brand are
> now **Apstar**. `docs/00-product-vision.md` records the rename and the naming rationale.

---

## The problem in one table

| Fact | Value | Source |
| --- | --- | --- |
| Tokenized RWAs on Stellar | **$6B+**, 12.7% of the global market, #4 chain | Stellar 2026 year in review (Dec 21, 2026) |
| Share of those RWAs actually used in DeFi | **~0.1%** | RedStone / Allium analyses |
| Tokenized repo on private ledgers | **~$7.5T/month** (Broadridge DLR alone) | Broadridge, Sept 2026 |
| SDF's stated next step | assets *"posted as collateral, financed in repo, or spent in a payment"* | Stellar 2026 year in review |

Holders who need short-term liquidity must redeem: cut-off times, T+1 settlement, fees, lost yield. Pooled lenders
(Blend, Templar) cannot absorb daily-NAV, transfer-restricted fund shares at scale — they depend on 24/7 prices and
liquidation bots, and they freeze when a feed goes stale. Banks do repo, but only on permissioned ledgers that
fintechs, anchors, market makers and crypto-native funds cannot access.

**Apstar is the missing primitive: a fixed-term, fixed-rate, bilateral repo desk on a public chain.**

---

## What we are building

1. **`apstar_desk` (Soroban / Rust SDK 30)** — escrowed cash offers, atomic delivery-versus-payment, SEP-40 NAV
   haircuts, margin calls with top-ups, roll, repurchase close, default close-out with excess returned, and
   issuer-aware "compliance hold" delivery.
2. **`apstar_oracle` (Soroban)** — a SEP-40 compliant NAV feed with a bounded price history, staleness metadata and
   the exact consumer interface used by Reflector and RedStone, so production swaps feed by config.
3. **`apps/web` (Next.js 16 / React 19)** — desk (live offer book), blotter, trade detail with on-chain event
   timeline and actions, issuer console, live transparency page and a verifiable proof page.

Everything the demo claims has a transaction hash in `evidence/evidence.json`, re-checkable with `pnpm verify`.

---

## Repository status

| Area | State |
| --- | --- |
| Research (ecosystem, competition, concept scoring, delivery plan) | ✅ complete — `stellar-hackathon-project-research/` |
| Implementation specification (this doc set) | ✅ complete — `docs/` |
| Web app (`apps/web`, Next 16 · React 19 · Tailwind 4) | ✅ implemented in fixture mode — all seven routes |
| Read APIs (`/api/book`, `/trades`, `/trades/[id]`, `/stats`, `/nav`, `/issuer`, `/verify`, `/health`) | ✅ fixture-backed, zod-shaped |
| `apstar_desk` / `apstar_oracle` contracts | ✅ written in `contracts/` (soroban-sdk 30.1.0) — uncompiled in this sandbox |
| Contract tests | ✅ 50 tests written (37 desk + 13 oracle; `cargo test --workspace`, not yet run) |
| Indexer + Postgres | ⏳ API routes serve fixtures until AP-033…AP-038 |
| Testnet deployment + evidence | ⏳ `/verify` shows an honest pre-deployment state |
| UI template | `dashboard/` — ported into `apps/web`, kept as the design source |

The build is driven by [`docs/14-build-playbook.md`](docs/14-build-playbook.md): numbered task cards with commands,
files, acceptance criteria and definition-of-done. Start there. What is actually built versus simulated is recorded in
[`docs/16-implementation-status.md`](docs/16-implementation-status.md).

---

## Run the app

```bash
pnpm install
pnpm dev          # http://localhost:3000
pnpm typecheck
pnpm lint
pnpm build

# contracts (requires Rust + stellar-cli)
cargo test --workspace
stellar contract build
```

| Route | What it does |
| --- | --- |
| `/` | Product narrative, live fixture book preview, compliance and proof sections |
| `/desk` | Offer book with filters, collateral/interest previews and post/open dialogs |
| `/blotter` | Positions, needs-action queue, holds and close-out state |
| `/trades/[id]` | Repo detail: `quote()` metrics, NAV chart, terms, event timeline, action panel |
| `/issuer` | Flags, authorization table (account vs contract), NAV publish, holds |
| `/transparency` | NAV history, data sources, deployment facts |
| `/verify` | Pre-deployment honesty: contracts pending, evidence empty, reproduce commands |

The app runs in **fixture mode** by default (`NEXT_PUBLIC_DATA_SOURCE=fixture`); every data screen shows a
"Demo data — contracts are not deployed" banner. No transaction is ever signed or sent yet.

---

## Documentation map

| Doc | What it decides |
| --- | --- |
| [`docs/README.md`](docs/README.md) | Index, reading order, conventions, definition of done |
| [`docs/00-product-vision.md`](docs/00-product-vision.md) | Problem, market evidence, personas, positioning, naming, non-goals, metrics |
| [`docs/01-architecture.md`](docs/01-architecture.md) | System design, trust boundaries, repo layout, stack, environments, flows |
| [`docs/02-repo-mechanics.md`](docs/02-repo-mechanics.md) | Repo primer, state machines, exact math, constants, errors, events |
| [`docs/03-desk-contract-spec.md`](docs/03-desk-contract-spec.md) | `apstar_desk`: storage, API, pseudocode, invariants, skeleton |
| [`docs/04-oracle-contract-spec.md`](docs/04-oracle-contract-spec.md) | `apstar_oracle`: SEP-40 interface, history, staleness, feed adapters |
| [`docs/05-test-assets-and-issuer.md`](docs/05-test-assets-and-issuer.md) | TBILL / TUSDC, SAC flags, issuer console, mock token |
| [`docs/06-backend-api-indexer.md`](docs/06-backend-api-indexer.md) | Indexer, Postgres schema, API contracts, cron, verification |
| [`docs/07-frontend-spec.md`](docs/07-frontend-spec.md) | Routes, screens, components, wallet transaction pipeline, states |
| [`docs/08-design-system.md`](docs/08-design-system.md) | Brand, tokens, typography, components, motion, data viz, copy voice |
| [`docs/09-testing-and-qa.md`](docs/09-testing-and-qa.md) | Test matrix (30+ Rust tests), fixtures, CI gates, QA passes |
| [`docs/10-deployment-runbook.md`](docs/10-deployment-runbook.md) | Toolchain pins, identities, deploy, bindings, Vercel, evidence |
| [`docs/11-demo-and-submission.md`](docs/11-demo-and-submission.md) | 4-minute demo script, BUIDL copy, judge reproduction, checklist |
| [`docs/12-delivery-plan.md`](docs/12-delivery-plan.md) | Hour-by-hour plan, epics, cut list, risks, freeze points |
| [`docs/13-security-and-compliance.md`](docs/13-security-and-compliance.md) | Threat model, auth matrix, invariants, regulatory positioning |
| [`docs/14-build-playbook.md`](docs/14-build-playbook.md) | Ordered AP-### task cards: the executable build plan |
| [`docs/15-glossary-and-references.md`](docs/15-glossary-and-references.md) | Glossary, verified facts, sources, unverified items |
| [`docs/16-implementation-status.md`](docs/16-implementation-status.md) | What is built, what is simulated, and the chain integration seam |

---

## Architecture at a glance

```
Browser (Next.js 16 / React 19 / Tailwind 4)
  Desk · Blotter · Trade detail · Issuer console · Transparency · Verify
  Stellar Wallets Kit 2.8 (Varial, formerly Freighter / xBull) ── simulate → sign → submit ──┐
                                                                        │ Soroban RPC
Next.js route handlers + indexer worker                                 │
  /api/book /api/trades /api/trades/[id] /api/nav /api/stats /api/verify /api/health │
  RPC getEvents → Postgres (offers, trades, events, nav_prices, cursor)  │
                                                                        ▼
Stellar testnet (Protocol 30)
  apstar_desk ── reads ──▶ apstar_oracle (SEP-40)  ·  Reflector / RedStone (SEP-40)
      │ transfer / authorized()
      ├──▶ TBILL SAC  (AUTH_REQUIRED | AUTH_REVOCABLE | AUTH_CLAWBACK_ENABLED)
      └──▶ TUSDC SAC  (labelled test dollar)
```

No server-side signing keys. The indexer only reads. The issuer, lender and borrower sign with their own wallets.

---

## Judging alignment (Stellar Hacks: Full Orbit)

| Rubric (100 pts) | How Apstar scores |
| --- | --- |
| Working product (30) | Live testnet app + one-command local run + `evidence.json` with every tx hash + `pnpm verify` |
| Innovation (25) | First public-chain term repo for tokenized Treasuries we found; compliance read from the token; on-chain margin lifecycle |
| Market fit (25) | $6B idle / 0.1% utilized; $7.5T/month private repo precedent; SDF explicitly names repo as next step; bps-on-interest revenue |
| Code quality (20) | 30+ Rust tests incl. real `AUTH_REQUIRED` SAC paths, clippy `-D warnings`, typed errors, generated TS bindings, zod-validated API, CI |

Deadline: **2026-12-29 20:00 UTC** (submit by 17:00 UTC). Build window: Dec 25 → Dec 29.

---

## Honest limitations (stated up front)

- Testnet only for the hackathon. Contracts are **unaudited**.
- Collateral (`TBILL`) and cash (`TUSDC`) are **labelled test assets**, not real fund shares or USDC. Their flags
  mirror real issuer controls but the issuer is a demo transfer agent.
- The NAV feed is published by a demo issuer key through `apstar_oracle`; production points at RedStone/Reflector.
- No retail offering, no custody of user keys, no legal wrapper. Compliance is enforced by the asset issuer's
  controls, not by the desk.

---

## License

MIT (planned — added with the first contract commit).
