# Apstar

**The compliance-aware term repo desk for tokenized Treasuries on Stellar.**

Apstar lets a treasury borrow USDC against the tokenized T-bills and money-market funds it already holds —
instead of redeeming them. Cash and collateral move in one atomic transaction in ~5 seconds. Interest accrues
actual/360. The issuer's own transfer controls (`AUTH_REQUIRED`, `AUTH_REVOCABLE`, `AUTH_CLAWBACK_ENABLED`)
decide who may hold the collateral, so regulated fund tokens can be financed without a bespoke permission layer.

> Formerly **Apogee Repo** (working name used during research). The product, contracts, packages and brand are
> now **Apstar**. `docs/00-product-vision.md` records the rename and the rationale.

---

## Live testnet deployment (2026-12-27)

| Item | Value |
| --- | --- |
| Network | Stellar testnet (Protocol 30) |
| `apstar_desk` | `CAS3GP3O4V6GO5PX33HKMIA65XETAXTTHPKXVS2IHVHXSWWO7MJYL4NO` |
| `apstar_oracle` | `CBZ5X6LDTW7B25MSITGWTNRQRPJX4MCBK2B7LSTM7NEY7TGZVNB6UEPW` |
| TBILL SAC | `CDH5EF7AG4EB2GSDF7KWXAN6Y4WC755PRJJZ2REYVY2MNXHYXECMXN45` |
| TUSDC SAC | `CBNGH7APHBJHYG7J7SAO5QLOVYBLF6NDZZ5YRYERDWZX4ORFVPX6O7UY` |
| Desk wasm hash | `5483a97b93f1ecc04be67c408db0442952b9a2b5a5add4046973fb637a1d292c` |
| Oracle wasm hash | `ea244ca0c4a46dc12d048dfb93168f9e5a84fb85c556011dfde285564095c2e7` |
| Evidence | 63/63 transactions SUCCESS, 2/2 wasm hashes match (`pnpm verify`) |
| Web app | https://apstar.vercel.app — Vercel, Root Directory `dashboard` |
| Database | Render Postgres (Frankfurt), migrated and seeded |
| CI | GitHub Actions green in all three jobs: contracts, web (typecheck, lint, 88 tests, build, Playwright), guardrails (run 52101751414) |
| Health | `ok` = DB up and RPC up and no indexer error; `indexer.fresh` reports lag <= 100 (the Hobby cron is daily) |

The first live atomic open (trade #1: 102,000 TBILL in, 100,000 TUSDC out) is `1f3f12…ac11`, with
`post_offer` `d6a18f…84ed`. Full hashes: `evidence/evidence.json` and `deployments/testnet.json`.

---

## The problem in one table

| Fact | Value | Source |
| --- | --- | --- |
| Tokenized RWAs on Stellar | **$6B+**, 12.7% of the global market, #4 chain | Stellar 2026 year in review (Dec 21, 2026) |
| Share of those RWAs actually used in DeFi | **~0.1%** | RedStone / Allium analyses |
| Tokenized repo on private ledgers | **~$7.5T/month** (Broadridge DLR alone) | Broadridge, Sept 2026 |
| SDF's stated next step | assets *"posted as collateral, financed in repo, or spent in a payment"* | Stellar 2026 year in review |

Holders who need short-term liquidity must redeem: cut-off times, T+1 settlement, fees, lost yield. Pooled lenders
(Blend, Templar) cannot absorb daily-NAV, transfer-restricted fund shares at scale. Banks do repo, but only on
permissioned ledgers.

**Apstar is the missing primitive: a fixed-term, fixed-rate, bilateral repo desk on a public chain.**

---

## What is in the repository

1. **`contracts/apstar-desk` (Soroban / Rust SDK 30)** — escrowed cash offers, atomic delivery-versus-payment,
   SEP-40 NAV haircuts, margin calls with top-ups, roll, repurchase close, default close-out with excess returned,
   and issuer-aware “compliance hold” delivery. 50 Rust tests.
2. **`contracts/apstar-oracle` (Soroban)** — SEP-40 NAV feed with bounded price history, staleness metadata and
   the consumer interface used by Reflector and RedStone. 18 Rust tests.
3. **`dashboard/` (Next.js 16 / React 19 / Tailwind 4)** — the Apstar frontend: landing, desk, blotter, trade
   detail, issuer console, transparency and verify pages. The original dashboard template was ported into this app.
4. **`packages/shared` and `packages/config`** — integer math matching the contracts, error copy, API/event schemas,
   network constants and the manifest loader.
5. **`packages/bindings/{desk,oracle,tbill,tusc}`** — generated TypeScript bindings for the live contracts.
6. **Backend inside `dashboard/`** — Drizzle + Postgres read model, event indexer, `/api/book`, `/api/trades`,
   `/api/trades/[id]`, `/api/nav`, `/api/stats`, `/api/issuer`, `/api/verify`, `/api/health`, the secured
   `/api/indexer/run` and the rate-limited `/api/indexer/sync`.
7. **Scripts and evidence** — testnet bootstrap/deploy, evidence verification (`pnpm verify`), screenshots in
   `evidence/screens/`.

---

## Status (honest)

| Area | State |
| --- | --- |
| Contracts, clippy, wasm build, 68 Rust tests | ✅ pass |
| Testnet assets + contracts + first atomic open | ✅ live; hashes in `evidence/` |
| Shared/config packages + Vitest (63 tests) | ✅ pass |
| Frontend in `dashboard/` (all seven routes) | ✅ built and Playwright smoke-tested in fixture mode |
| DB schema, migration, indexer, label seed | ✅ tested against local Postgres and live testnet events |
| Read APIs, verify, health, indexer route | ✅ live on the deployment; `/api/verify` 63/63 + 2/2; `/api/health` is 200 when DB and RPC are up and the indexer has no error (`indexer.fresh` shows lag <= 100) |
| Verify page | ✅ live 63/63 evidence + 2/2 wasm |
| Wallet signing pipeline | [~] code + unit tests present; not tested with a browser wallet |
| Pages reading live APIs | ✅ pages read Postgres + chain when `DATABASE_URL` or `NEXT_PUBLIC_DATA_SOURCE=chain` is set; fixture mode stays the default without env |
| Full `run-demo.sh` lifecycle script | [~] core, default and hold scenes passed on testnet; one combined `--with-defaults` run still pending; hashes in `evidence/evidence.json` |
| Live deployment (Vercel + Render Postgres) | ✅ live at https://apstar.vercel.app since 2026-12-27 |
| Live read model | ✅ indexer backfilled from the deploy ledger: 37 events, 11 offers, 8 trades, 2 NAV points |
| CI on GitHub | ✅ green in all three jobs (run 52101751414) |
| Wallet QA, demo video, BUIDL submission | [ ] manual steps remaining |

What is actually built versus simulated is tracked in
[`docs/16-implementation-status.md`](docs/16-implementation-status.md) and
[`docs/14-build-playbook.md`](docs/14-build-playbook.md).

---

## Run locally

```bash
pnpm install
pnpm dev                 # http://localhost:3000 (fixture mode, no env needed)
pnpm typecheck && pnpm lint && pnpm test && pnpm build
pnpm e2e                 # Playwright smoke tests (fixture mode)

# contracts (Rust + stellar-cli 30.1.0)
cargo test --workspace
stellar contract build
```

### Live backend mode (optional)

```bash
# local Postgres (or Render/Neon); any URL works
docker run -d --name apstar-pg -p 55432:5432 -e POSTGRES_USER=apstar -e POSTGRES_PASSWORD=apstar -e POSTGRES_DB=apstar postgres:16
export DATABASE_URL='postgres://apstar:apstar@localhost:55432/apstar'
pnpm db:migrate
pnpm seed-parties
pnpm indexer:once                                             # indexes live testnet events

# chain-mode build (Vercel uses the same env names); use values from deployments/testnet.json
export NEXT_PUBLIC_DATA_SOURCE=chain NEXT_PUBLIC_NETWORK=testnet
export NEXT_PUBLIC_DESK_ID=<contracts.desk.id>
export NEXT_PUBLIC_ORACLE_ID=<contracts.oracle.id>
export NEXT_PUBLIC_TBILL_SAC=<assets.TBILL.sac>
export NEXT_PUBLIC_TUSDC_SAC=<assets.TUSDC.sac>
pnpm build                                                    # prebuild copies evidence + manifest into dashboard/
pnpm --filter @apstar/web start                               # pages and /api/* read Postgres + RPC
# Vercel: set Root Directory to dashboard; see docs/10 §7 for env keys and the daily Hobby cron.
pnpm verify                                                   # re-checks every evidence hash and wasm hash
curl -s localhost:3000/api/health | jq
curl -s localhost:3000/api/trades/1 | jq '.data.quote.ratioBps'
```

Set `CRON_SECRET` to enable `POST /api/indexer/run` with `Authorization: Bearer $CRON_SECRET`.
`pnpm publish:evidence` copies the manifest and evidence into `dashboard/` for a Vercel build; `pnpm build` also runs it as a prebuild step.

### Live demo lifecycle

```bash
./scripts/run-demo.sh                  # offer, open, NAV shock, margin call, top-up, close (then pnpm verify)
./scripts/run-demo.sh --offer-only     # post one open offer for the desk screen
./scripts/run-demo.sh --with-defaults  # also run the 60 s default scene and compliance-hold scene (waits ~2.5 min)
./scripts/run-demo.sh --hold-only      # replay only open -> deauthorize -> close -> hold -> release
```

The script uses the local demo keys from `.env.local`, checks balances and status after every step, and appends
hashes with stable keys to `evidence/evidence.json`. It sets `NODE_OPTIONS=--dns-result-order=ipv4first` and retries
transient RPC failures; it never records a hash it did not observe.

| Route | What it shows |
| --- | --- |
| `/` | Product narrative, desk preview, compliance and proof sections |
| `/desk` | Offer book with filters, collateral/interest previews and post/open dialogs |
| `/blotter` | Positions, needs-action queue, holds and close-out state |
| `/trades/[id]` | Repo detail: `quote()` metrics, NAV chart, terms, event timeline, action panel |
| `/issuer` | Flags, authorization table, NAV publish, holds |
| `/transparency` | NAV history, sources, deployment facts |
| `/verify` | Live on-chain verification: contracts, evidence hashes, re-check, reproduce commands |

`/verify` always reads live RPC and evidence. In chain mode (`DATABASE_URL` set or `NEXT_PUBLIC_DATA_SOURCE=chain`), the other pages read Postgres + live contract reads; without those vars the app stays in fixture mode with a visible banner.

---

## Screenshots

| | |
| --- | --- |
| ![Landing — live offer and stats](evidence/screens/01-landing.png) | ![Offer book with a live offer](evidence/screens/02-desk.png) |
| ![Open a repo dialog](evidence/screens/03-open-dialog.png) | ![Trade detail — ratio gauge and timeline](evidence/screens/04-trade.png) |
| ![Margin call dialog](evidence/screens/05-margin.png) | ![Default close-out split](evidence/screens/06-default.png) |
| ![Issuer console](evidence/screens/07-issuer.png) | ![Verify — green evidence table](evidence/screens/08-verify.png) |

Mobile (390×844): ![Mobile desk](evidence/screens/09-mobile.png)

Captured from the live deployment at https://apstar.vercel.app on 2026-12-27 (chain mode with Render Postgres and the
testnet contracts) at 1440×900, mobile 390×844. Trade #1 shows the margin-call state; trade #8 is past maturity and
grace, so its "Claim default" dialog is live on `/trades/8`.

---

## Architecture at a glance

See [`ARCHITECTURE.md`](ARCHITECTURE.md) for the full diagram and trust boundaries.

```
Browser (Next.js 16 / React 19 / Tailwind 4 in dashboard/)
  Desk · Blotter · Trade detail · Issuer console · Transparency · Verify
  Stellar Wallets Kit 2.8 (lazy) ── simulate → sign → submit ──┐
                                                                │ Soroban RPC
Next.js route handlers + indexer worker                         │
  /api/book /api/trades /api/trades/[id] /api/nav /api/stats    │
  /api/verify /api/health /api/indexer/run (secured)            │
  RPC getEvents → Postgres (offers, trades, events, nav_prices) │
                                                                ▼
Stellar testnet (Protocol 30)
  apstar_desk ── reads ──▶ apstar_oracle (SEP-40)
      │
      ├──▶ TBILL SAC  (AUTH_REQUIRED | AUTH_REVOCABLE | AUTH_CLAWBACK_ENABLED)
      └──▶ TUSDC SAC  (labelled test dollar)
```

No server-side signing keys. The indexer only reads. The issuer, lender and borrower sign with their own wallets.

---

## Judging alignment (Stellar Hacks: Full Orbit)

| Rubric (100 pts) | How Apstar scores |
| --- | --- |
| Working product (30) | Live testnet contracts, deployed app at https://apstar.vercel.app, server APIs, verify page and one-command local run; browser-wallet QA remains |
| Innovation (25) | First public-chain term repo for tokenized Treasuries we found; compliance read from the token; on-chain margin lifecycle |
| Market fit (25) | $6B idle / 0.1% utilized; $7.5T/month private repo precedent; SDF names repo as next step; bps-on-interest revenue |
| Code quality (20) | 68 Rust tests incl. real `AUTH_REQUIRED` SAC paths, clippy `-D warnings`, typed errors, generated TS bindings, zod-validated API, Vitest + Playwright, CI |

Deadline: **2026-12-29 20:00 UTC** (submit by 17:00 UTC). Build window: Dec 25 → Dec 29.

---

## Honest limitations

- Testnet only for the hackathon. Contracts are **unaudited**.
- Collateral (`TBILL`) and cash (`TUSDC`) are **labelled test assets**, not real fund shares or USDC. Their flags
  mirror real issuer controls but the issuer is a demo transfer agent.
- The NAV feed is published by a demo issuer key through `apstar_oracle`; production points at RedStone/Reflector
  (the transparency page shows the production feed as unavailable until configured).
- No retail offering, no custody of user keys, no legal wrapper. Compliance is enforced by the asset issuer's
  controls, not by the desk.
- The UI pages read live Postgres + chain data when deployed in chain mode; the local default without env is
  fixture mode. Real wallet signing is coded but not yet verified with a browser wallet.

---

## Documentation map

| Doc | What it decides |
| --- | --- |
| [`docs/README.md`](docs/README.md) | Index, reading order, conventions |
| [`docs/00-product-vision.md`](docs/00-product-vision.md) | Problem, market, personas, positioning, metrics |
| [`docs/01-architecture.md`](docs/01-architecture.md) | System design, trust boundaries, repo layout |
| [`docs/02-repo-mechanics.md`](docs/02-repo-mechanics.md) | Repo primer, state machines, exact math, errors, events |
| [`docs/03-desk-contract-spec.md`](docs/03-desk-contract-spec.md) | `apstar_desk` storage, API, invariants |
| [`docs/04-oracle-contract-spec.md`](docs/04-oracle-contract-spec.md) | `apstar_oracle` SEP-40 interface |
| [`docs/05-test-assets-and-issuer.md`](docs/05-test-assets-and-issuer.md) | TBILL / TUSDC, SAC flags, issuer console |
| [`docs/06-backend-api-indexer.md`](docs/06-backend-api-indexer.md) | Indexer, Postgres schema, API contracts |
| [`docs/07-frontend-spec.md`](docs/07-frontend-spec.md) | Routes, screens, components, wallet pipeline |
| [`docs/08-design-system.md`](docs/08-design-system.md) | Brand, tokens, typography, motion, copy |
| [`docs/09-testing-and-qa.md`](docs/09-testing-and-qa.md) | Test matrix, fixtures, CI gates, QA |
| [`docs/10-deployment-runbook.md`](docs/10-deployment-runbook.md) | Toolchain pins, deploy, bindings, Vercel, evidence |
| [`docs/11-demo-and-submission.md`](docs/11-demo-and-submission.md) | Demo script, BUIDL copy, checklists |
| [`docs/12-delivery-plan.md`](docs/12-delivery-plan.md) | Plan, cut list, risks |
| [`docs/13-security-and-compliance.md`](docs/13-security-and-compliance.md) | Threat model, invariants, positioning |
| [`docs/14-build-playbook.md`](docs/14-build-playbook.md) | Ordered AP-### task cards and statuses |
| [`docs/15-glossary-and-references.md`](docs/15-glossary-and-references.md) | Glossary and sources |
| [`docs/16-implementation-status.md`](docs/16-implementation-status.md) | What is built vs simulated |
| [`ARCHITECTURE.md`](ARCHITECTURE.md) | Short architecture for reviewers |
| [`SECURITY.md`](SECURITY.md) | Disclosure policy and testnet disclaimer |

---

## License

MIT (see [`LICENSE`](LICENSE) if present; add before submission if missing).
