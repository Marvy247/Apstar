# 16 · Implementation status

**Updated:** 2026-12-26 · **Branch:** `main` · **Last code commit:** `0cfd22b`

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
| Verify | ✅ live RPC check of 26 hashes and 2 wasm hashes | `/verify` |
| Wallet UI | ✅ connect, demo session, network + role display, `signTransaction` | `components/wallet` |
| Transaction pipeline | [~] state machine, error map, action builders, hooks; no browser-wallet QA yet | `lib/chain/tx.ts`, `lib/chain/actions.ts` |
| Contracts | ✅ compile, lint, build wasm | `contracts/` |
| Contract tests | ✅ 68 pass (50 desk + 18 oracle) | `contracts/*/src/test.rs` |
| Testnet assets | ✅ TBILL (flags 11) + TUSDC (flags 0) SACs live | `scripts/issue-assets.ts` |
| Testnet contracts | ✅ oracle + desk live; NAV 1.0000, first atomic open (trade #1) | `deployments/testnet.json` |
| Indexer + Postgres | ✅ Drizzle schema, migration, live index run (7 events), idempotent second run | `dashboard/lib/db`, `dashboard/lib/chain/indexer.ts` |
| Read APIs | [~] DB + live quote for trades; `/api/book` has no open row until a new offer is posted | `/api/*` |
| Verify / health | ✅ verify 26/26 + 2/2; health logic in place (RPC is intermittent from the build machine) | `/api/verify`, `/api/health` |
| Tests | ✅ 88 Vitest tests (63 packages + 25 web), 8 Playwright smoke tests | `pnpm test`, `pnpm e2e` |
| Demo lifecycle script | [ ] `run-demo.sh` not written | AP-054 |
| Live deployment | [ ] Vercel + Neon, CI on GitHub, video, BUIDL need external accounts | AP-055…AP-064 |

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
passes 26/26 transactions and 2/2 wasm hashes.

---

## 2. Stack decisions

- The dashboard template folder (`dashboard/`) now **is** the web app. The full Apstar frontend was moved into it
  and `apps/web` was deleted. Workspace packages are `dashboard`, `packages/*`, `packages/bindings/*`.
- Pinned: `next@16.5.3`, `react@19.3.1`, `tailwindcss@4.3.5`, `@creit.tech/stellar-wallets-kit@2.8.0`,
  `@stellar/stellar-sdk@17.5.0`, `drizzle-orm@0.45.4`, `pg@8.23.1`, `vitest@5.1.2`, `@playwright/test`.
- Dark-only. Wallet kit is imported dynamically, so it never enters the server bundle.

---

## 3. Data sources

- **Fixture mode (default on the pages):** `dashboard/lib/fixtures.ts` + `lib/data.ts` provide the spec worked
  example. The UI shows a “Demo data” banner.
- **Live API mode:** with `DATABASE_URL` set, `/api/*` reads Postgres and live contract quotes. `pnpm db:migrate`,
  `pnpm seed-parties` and `pnpm indexer:once` (with `NODE_OPTIONS='--conditions=react-server'`) populate it.
- **Verify:** always live — reads `evidence/evidence.json`, calls RPC `getTransaction` for every hash and compares
  on-chain wasm hashes with the manifest.
- **Wallet actions:** demo sessions stay simulated. Wallet sessions use `lib/chain/tx.ts` and the generated
  bindings to simulate, sign, submit and poll. This path has unit tests but has not been run with a real browser
  wallet yet.

All amounts are strings in token base units at the API boundary and `bigint` inside the math helpers.

---

## 4. Known gaps

1. Pages do not yet read from the React Query hooks/APIs; they render fixture data. The live `/verify` page and
   `/api/*` endpoints are real.
2. `/api/book` returns an empty list on the current chain state because offer #1 is filled. Post an open offer to
   see a row.
3. `scripts/run-demo.sh` (full lifecycle with holds and assertions) is not written.
4. Vercel/Neon deployment, GitHub CI run, final screenshots and demo video are pending external accounts.
5. The testnet RPC occasionally times out from the build machine; API reads retry up to 5 times.

---

## 5. Commands

```bash
pnpm dev                 # dashboard on :3000 (fixture mode)
pnpm test                # 63 package tests + 25 web tests
pnpm e2e                 # Playwright smoke tests (uses local Chrome or CI Chromium)
pnpm verify              # evidence + wasm check against RPC
pnpm publish:evidence    # copy evidence + manifest into dashboard/ for builds
pnpm bindings:smoke      # generated bindings against live contracts
NODE_OPTIONS='--conditions=react-server' pnpm indexer:once
```
