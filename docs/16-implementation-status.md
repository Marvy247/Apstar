# 16 · Implementation status

**Updated:** 2026-12-27 · **Branch:** `main` · **Last code commit:** `324c351`

This file records what is actually built, what is simulated, and where the chain plugs in.

---

## 1. What runs today

| Area | State | Where |
| --- | --- | --- |
| Monorepo | ✅ pnpm workspace (`dashboard`, `packages/*`, `packages/bindings/*`) | `pnpm-workspace.yaml` |
| Shared packages | ✅ `@apstar/shared` + `@apstar/config`; 63 Vitest tests | `packages/shared`, `packages/config` |
| Web app | ✅ Next 16.5.3 · React 19.3.1 · Tailwind 4.3.5, ported into the template folder; `apps/` removed | `dashboard/` |
| Landing page | ✅ full narrative, desk preview | `/` |
| Offer book | ✅ filters, sort, post/open dialogs, quote preview | `/desk` |
| Blotter | ✅ tabs, next-action logic, holds column | `/blotter` |
| Trade detail | ✅ metrics, NAV chart, terms, timeline, holds, action panel | `/trades/[id]` |
| Issuer console | ✅ flags, authorization table, NAV publish, holds | `/issuer` |
| Transparency | ✅ NAV history, sources, deployment facts | `/transparency` |
| Verify | ✅ live RPC check of 63 hashes and 2 wasm hashes | `/verify` |
| Wallet UI | ✅ connect, demo session, network + role display, `signTransaction` | `components/wallet` |
| Transaction pipeline | [~] state machine, error map, action builders, hooks; no browser-wallet QA yet | `lib/chain/tx.ts`, `lib/chain/actions.ts` |
| Contracts | ✅ compile, lint, build wasm | `contracts/` |
| Contract tests | ✅ 68 pass (50 desk + 18 oracle) | `contracts/*/src/test.rs` |
| Testnet assets | ✅ TBILL (flags 11) + TUSDC (flags 0) SACs live | `scripts/issue-assets.ts` |
| Testnet contracts | ✅ oracle + desk live; full demo lifecycle, default and hold scenes indexed (11 offers, 8 trades including the live demo extras) | `deployments/testnet.json` |
| Indexer + Postgres | ✅ Drizzle schema, migration; live DB backfilled from deploy ledger 6443697 (37 events, 11 offers, 8 trades, 2 NAV points; 2 open offers, 3 open repos) | `dashboard/lib/db`, `dashboard/lib/chain/indexer.ts` |
| Read APIs | ✅ DB + live quote for trades; `/api/book` lists open offers #2 and #10 on the live deployment (expired offers are hidden) | `/api/*` |
| Verify / health | ✅ `/api/verify` 63/63 + 2/2 live; `/api/health` is 200 when DB and RPC are up and the indexer has no error; `indexer.fresh` reports lag <= 100 | `/api/verify`, `/api/health` |
| Tests | ✅ 88 Vitest tests (63 packages + 25 web), 8 Playwright smoke tests; GitHub CI green run [52101751414](https://github.com/Marvy247/Apstar/actions/runs/52101751414) | `pnpm test`, `pnpm e2e` |
| Demo lifecycle script | [~] core flow, `--offer-only`, `--with-defaults` default scene and `--hold-only` hold scene passed; one combined `--with-defaults` run still pending | AP-054 |
| Pages in live mode | ✅ `/`, `/desk`, `/blotter`, `/trades/[id]`, `/issuer`, `/transparency`, `/verify` read Postgres + chain when `DATABASE_URL` or `NEXT_PUBLIC_DATA_SOURCE=chain` is set | `dashboard/lib/live-data.ts`, `dashboard/lib/data.ts` |
| Wallet QA | [~] signing pipeline has unit tests; no real browser-wallet run yet | `components/wallet`, `lib/chain/tx.ts` |
| Live deployment | ✅ Vercel at https://apstar.vercel.app (Root Directory `dashboard`) + Render Postgres (Frankfurt); CI green; wallet QA, demo video and BUIDL submission remain | AP-055…AP-064 |

The contracts are implemented to the frozen ABI in docs 03/04 (29 desk entrypoints, 34 desk error codes,
SEP-40 oracle, typed events, `I256` math, two-hold compliance path).

```bash
cargo fmt --all -- --check && cargo clippy --workspace --all-targets -- -D warnings
cargo test --workspace                     # 50 desk + 18 oracle tests pass
stellar contract build                     # apstar_desk.wasm, apstar_oracle.wasm, mock_collateral.wasm
```

Live testnet deployment (2026-12-26): oracle `CBZ5X6LDTW7B25MSITGWTNRQRPJX4MCBK2B7LSTM7NEY7TGZVNB6UEPW`, desk
`CAS3GP3O4V6GO5PX33HKMIA65XETAXTTHPKXVS2IHVHXSWWO7MJYL4NO`, TBILL SAC `CDH5EF7AG4EB2GSDF7KWXAN6Y4WC755PRJJZ2REYVY2MNXHYXECMXN45`,
TUSDC SAC `CBNGH7APHBJHYG7J7SAO5QLOVYBLF6NDZZ5YRYERDWZX4ORFVPX6O7UY`. `pnpm verify:setup` passes; `pnpm verify`
passes 63/63 transactions and 2/2 wasm hashes.

---

## 2. Stack decisions

- The dashboard template folder (`dashboard/`) now **is** the web app. The full Apstar frontend was moved into it
  and `apps/web` was deleted. Workspace packages are `dashboard`, `packages/*`, `packages/bindings/*`.
- Pinned: `next@16.5.3`, `react@19.3.1`, `tailwindcss@4.3.5`, `@creit.tech/stellar-wallets-kit@2.8.0`,
  `@stellar/stellar-sdk@17.5.0`, `drizzle-orm@0.45.4`, `pg@8.23.1`, `vitest@5.1.2`, `@playwright/test`.
- Dark-only. Wallet kit is imported dynamically, so it never enters the server bundle.

---

## 3. Data sources

- **Fixture mode:** `dashboard/lib/fixtures.ts` + `lib/data.ts` provide the spec worked example when no database or
  chain flag is set. The UI shows a “Demo data” banner.
- **Live mode:** pages and `/api/*` read Postgres and live contract reads when `DATABASE_URL` is set or
  `NEXT_PUBLIC_DATA_SOURCE=chain`. `pnpm db:migrate`, `pnpm seed-parties` and `pnpm indexer:once` (the root script
  sets the react-server conditions) populate the database. A chain-mode build needs
  `NEXT_PUBLIC_NETWORK=testnet` and the four `NEXT_PUBLIC_*_ID/SAC` values; `dashboard/lib/live-data.ts` shapes the
  rows into the UI types.
- **Verify:** always live — reads `evidence/evidence.json`, calls RPC `getTransaction` for every hash and compares
  on-chain wasm hashes with the manifest.
- **Wallet actions:** demo sessions stay simulated. Wallet sessions use `lib/chain/tx.ts` and the generated
  bindings to simulate, sign, submit and poll. This path has unit tests but has not been run with a real browser
  wallet yet.

All amounts are strings in token base units at the API boundary and `bigint` inside the math helpers.

---

## 4. Known gaps

1. Wallet signing (post offer, open, margin call, top up, close, issuer actions) has unit tests but no real
   browser-wallet QA yet; use the demo session or the scripted `run-demo.sh` for chain actions until then.
2. The app is live at https://apstar.vercel.app on Vercel + Render Postgres. Wallet QA, the combined demo run, the
   final recorded video and the BUIDL submission are still pending. `dashboard/vercel.json` uses Root Directory
   `dashboard` and a daily Hobby cron (`POST /api/indexer/sync` refreshes after wallet actions). Health is
   200 when DB and RPC are up and the indexer has no error; on Hobby the daily cron lets lag pass 100, so
   `indexer.fresh` turns false. Run `pnpm indexer:once` or `POST /api/indexer/run` before a demo. GitHub CI is
   green (run 52101751414).
3. The testnet RPC from the local build machine intermittently returns `fetch failed` / `Account not found` before a
   connection warms up. Chain reads retry up to 12 times and the demo script up to 20 times; the pages and APIs retry
   too, but local scripts can be slow. Vercel's network should be more reliable.
4. The `scripts/run-demo.sh --with-defaults` run was split across passing runs (core flow + default scene passed, then
   the hold scene was fixed to open before deauthorizing and passed with `--hold-only`). All 63 hashes verify; a single
   combined run from a fresh shell is still worth doing before the final video.

---

## 5. Commands

```bash
pnpm dev                 # dashboard on :3000 (fixture mode)
pnpm test                # 63 package tests + 25 web tests
pnpm e2e                 # Playwright smoke tests (uses local Chrome or CI Chromium)
pnpm verify              # evidence + wasm check against RPC
pnpm publish:evidence    # copy evidence + manifest into dashboard/ for builds
pnpm bindings:smoke      # generated bindings against live contracts
./scripts/run-demo.sh    # full live lifecycle; appends evidence then verifies
./scripts/run-demo.sh --offer-only     # seed one open offer
./scripts/run-demo.sh --with-defaults  # include default and hold scenes
pnpm indexer:once
```
