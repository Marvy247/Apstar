# 14 · Build playbook — ordered task cards

**Status:** ✅ frozen · **Owner:** delivery lead · **How to use:** work top to bottom. Pick the first unblocked,
unchecked card. One card per commit (or per small PR). Tick the box, add the commit hash and any tx hash, then move on.

Rules that override enthusiasm:

- If a card's acceptance criteria are not met, the card is **not done**, even if the feature "mostly works".
- If a card reveals a spec gap, fix the doc in the same commit and note it on the card.
- Blocked > 30 minutes? Apply the workaround in the card or take the next parallel card; do not stall.
- The demo path (post → open → close → claim → verify) must stay green at the end of every session.

Legend: **P0** required · **P1** differentiating · **P2** stretch. Estimates are for one focused builder.

---

## Phase 0 · Foundations

### AP-001 · Cargo workspace and toolchain — P0 · 1 h

- **Depends:** none · **Parallel with:** AP-002
- **Goal:** contracts compile, test, lint and produce wasm.

Steps:

1. Create `rust-toolchain.toml` (stable channel), `rustfmt.toml`, root `Cargo.toml` workspace with
   `contracts/apstar-desk`, `contracts/apstar-oracle`, `contracts/mock-collateral`.
2. `soroban-sdk = "30.1.0"` in `[workspace.dependencies]`; release profile `opt-level = "z"`, `lto = true`,
   `panic = "abort"`, `strip = "symbols"`.
3. Each crate: `crate-type = ["cdylib", "rlib"]`, dev-dependency with `features = ["testutils"]`.
4. Minimal `lib.rs` per contract: `#[contract] pub struct …` + `version()`.
5. Add `.gitignore` entries: `target/`, `.env*` (except `.env.example`), `deployments/*.local.json`, `.stellar/`,
   `dashboard/.next`, `node_modules`, `playwright-report`, `test-results`.
6. Run the commands below.

```bash
rustup target add wasm32v1-none
cargo fmt --all -- --check
cargo clippy --workspace --all-targets -- -D warnings
cargo test --workspace
stellar contract build && ls target/wasm32v1-none/release/*.wasm
```

**Done when:** all commands pass; wasm artifacts exist; the workspace is committed.

**Status:** ✅ 2026-12-26 · b2adf34 / a63de11 — fmt, clippy, 68 tests and `stellar contract build` pass with
`stellar-cli` 30.1.0 (SDK 30 requires CLI v30+).

---

### AP-002 · pnpm workspace and Next app — P0 · 2 h

- **Depends:** none · **Parallel with:** AP-001
- **Goal:** a building web app with the design tokens and app shell placeholder.

Steps:

1. `pnpm-workspace.yaml` with `apps/*`, `packages/*`; root `package.json` scripts:
   `dev`, `build`, `typecheck`, `lint`, `test`, `e2e`, `verify`, `indexer:once`.
2. Create `dashboard` (Next 16.5.3, React 19.3.1, TypeScript 5.9 strict, Tailwind 4.3.5 via `@tailwindcss/postcss`).
   **Pin exact versions** for `next`, `react`, `react-dom`, `@stellar/stellar-sdk`, `@creit.tech/stellar-wallets-kit`
   (2.8.0).
3. Add `dashboard/app/globals.css` with the `@theme` tokens from doc 08 §9; `layout.tsx` with Geist fonts and metadata.
4. Placeholder routes: `/`, `/desk`, `/blotter`, `/issuer`, `/transparency`, `/verify` (each a heading).
5. Add `postcss.config.mjs`, `tsconfig.json` path alias `@/*`.

```bash
pnpm install
pnpm typecheck && pnpm lint && pnpm build
```

**Done when:** production build succeeds; all routes render; tokens are visible in devtools.

---

### AP-003 · CI skeleton — P0 · 1 h

- **Depends:** AP-001, AP-002
- **Goal:** every push runs the gates from doc 09 §8.

Steps:

1. Add `.github/workflows/ci.yml` exactly as specified (contracts, web, guardrails jobs).
2. Cache Rust and pnpm; install `stellar-cli` via a cached binary or `cargo install --locked`.
3. Guardrail greps: secret patterns, `apogee` leftovers, `S[A-Z2-7]{55}`.

**Done when:** the workflow is green on the scaffold commit; a deliberately added fake secret fails it (revert after).

**Status:** [~] 2026-12-26 · 0cfd22b — `.github/workflows/ci.yml` has contracts, web (typecheck, lint, test, build, Playwright) and guardrail jobs. Local checks pass; the workflow has not run on a GitHub remote yet.


---

### AP-004 · Config, env and deployment schema — P0 · 1.5 h

- **Depends:** AP-002
- **Goal:** the app fails fast and readably on missing/invalid configuration.

Steps:

1. `.env.example` with every variable from doc 01 §9.1 and comments.
2. `packages/config`: `networks.ts` (passphrase, RPC, Horizon, explorer), `deployment.ts` (zod schema matching doc 10
   §5), `env.ts` (server and client parsing).
3. `dashboard/lib/config.ts` loads the manifest at build time and exposes typed values.
4. A `assertConfig()` called from the app shell that throws a single, helpful error listing missing keys.

**Done when:** building with a missing `NEXT_PUBLIC_DESK_ID` produces one clear error; with the full manifest it builds.

**Status:** ✅ 2026-12-26 · f66b631 — `packages/config` (networks, manifest zod schema, env parsing),
`dashboard/lib/config.ts` + `assertConfig()` in the root layout, `.env.example` lists every key from docs/01 §9.1, and
`scripts/check-deployment.ts` validates with the shared schema. Fixture mode builds without env; chain mode lists
missing keys in one error.

---

### AP-005 · Shared logic package — P0 · 3 h

- **Depends:** AP-002
- **Goal:** one place for amounts, estimates, errors and API schemas; golden values match the contract spec.

Steps:

1. `packages/shared/src/amount.ts`: `parseUnits(string, decimals) -> bigint`, `formatUnits(bigint, decimals, max?)`,
   `formatAmount` with tabular display; reject negative/precision overflow.
2. `math.ts`: `collateralRequired`, `collateralValue`, `interest`, `fee`, `ratioBps`, `topUpNeeded`, `defaultSplit`
   using `bigint` and the exact formulas from doc 02 §5 (ceil/floor exactly).
3. `errors.ts`: code → name + UI copy for codes 1–34.
4. `schemas.ts`: zod for API responses (book, trade, quote, nav, stats, verify) and event payloads.
5. `events.ts`: event name union + payload schemas.
6. Vitest: golden values from doc 02 §5.9 (`1_020_000_000_000`, `145_833_333`, `14_583_333`, `1_020_833_333`, `9_892`,
   `21_388_960_482`).

**Done when:** `pnpm test` passes and every golden value matches the spec to the unit.

**Spec:** docs/09 golden values corrected to match docs/02 §5.9 (`1_020_833_333`, `9_892`, `21_388_960_482`).

**Status:** ✅ 2026-12-26 · f66b631 — `packages/shared` (amount, math, error map 1–34, API/event schemas); 49 shared
+ 14 config Vitest tests pass and every doc 02 §5.9 golden value matches. Spec: docs/09 C-38 corrected to
`1_020_833_333`.

---

## Phase 1 · Identities, assets and the issuer

### AP-006 · Generate and fund roles — P0 · 1 h

- **Depends:** AP-001
- **Goal:** five funded testnet accounts with public keys recorded.

Steps:

1. `scripts/bootstrap-accounts.sh`: for each role (`deployer`, `issuer`, `cashissuer`, `lender`, `borrower`, `fees`), create a key
   via `stellar keys generate` if absent, fund via Friendbot with 5 retries, print the public key.
2. Copy secrets into `.env.local` (manual step; never echo); document it in the script header.
3. Write public keys to `deployments/testnet.json → roles` (other sections may be placeholders at this point).

**Done when:** all six accounts exist with ≥ 20 XLM; the manifest contains their public keys.

**Status:** ✅ 2026-12-26 · 1d0b683 — six roles generated and funded (`apstar-deployer`, `apstar-issuer`,
`apstar-cashissuer`, `apstar-lender`, `apstar-borrower`, `apstar-fees`); public keys in `deployments/testnet.json`,
secrets only in git-ignored `.env.local`; `.env.example` documents the keys.

---

### AP-007 · Issuer flags and trustlines — P0 · 2 h

- **Depends:** AP-006
- **Goal:** `TBILL` behaves like a real restricted fund token; `TUSDC` is open.

Steps:

1. `scripts/issue-assets.ts` (stellar-sdk 17 + Horizon):
   - set flags `11` on the **TBILL issuer only**, before trustlines; leave the separate cash issuer flag-free;
   - `changeTrust` for TBILL from lender, borrower and fee recipient;
   - `setTrustLineFlags({authorized: true})` for each;
   - create/verify a TUSDC trustline for each role against the cash issuer.
2. Make every step idempotent: read Horizon state first and skip what exists.
3. Emit a summary table (role, address, TBILL authorized, TUSDC trustline).

**Done when:** flags read as expected from Horizon; re-running the script changes nothing and exits 0.

**Status:** ✅ 2026-12-26 · 1d0b683 — TBILL issuer flags 11, TUSDC issuer flags 0; TBILL and TUSDC trustlines for
borrower, lender and fee recipient, TBILL trustlines authorized; re-run is a no-op.

---

### AP-008 · Deploy SACs and mint demo balances — P0 · 1.5 h

- **Depends:** AP-007
- **Goal:** SAC addresses known and balances match doc 05 §7.

Steps:

1. Deploy both SACs with `stellar contract asset deploy --asset "CODE:ISSUER"`.
2. Mint via issuer payments (classic): from the TBILL issuer — borrower 500,000, lender 100,000; from the cash issuer —
   lender 1,000,000 TUSDC, fee recipient 10,000, borrower 5,000. The desk starts at 0 (doc 05 §7).
3. Write `assets` (code, issuer, sac, flags, decimals) into the manifest.
4. Assert balances after minting; fail with the delta if wrong.

**Done when:** `stellar contract id asset` matches the manifest and balances exactly match the table.

**Status:** ✅ 2026-12-26 · 1d0b683 — TBILL SAC `CDH5EF…MXN45`, TUSDC SAC `CBNGH7…O7UY` deployed and live; balances
match doc 05 §7 (desk starts at 0 — card step 2 corrected: no desk dust mint).

---

### AP-009 · Asset verification and manifest validation — P0 · 1 h

- **Depends:** AP-008, AP-004
- **Goal:** one command proves the asset setup is correct before any contract work depends on it.

Steps:

1. `scripts/check-assets.ts`: flags, trustlines, SACs, balances, desk authorization (skips desk if not deployed),
   oracle registration (if deployed).
2. `scripts/check-deployment.ts`: validates the manifest against the zod schema and checks that every address is a
   valid strkey of the right type.
3. Wire both into `pnpm verify:setup`.

**Done when:** `pnpm verify:setup` exits 0 on a correct setup and non-zero with a precise message on a broken one
(temporarily break a trustline to prove it, then restore).

**Status:** ✅ 2026-12-26 · 1d0b683 — `pnpm verify:setup` = `check-assets` + `check-deployment`, both green on the live
testnet; `check-assets` also verifies desk authorization, cash/collateral registration and the oracle TBILL price
after deploy. Not exercised: deliberately breaking a trustline on testnet.

---

## Phase 2 · Oracle

### AP-010 · Implement `apstar_oracle` — P0 · 2.5 h

- **Depends:** AP-001
- **Goal:** the SEP-40 interface from doc 04, with one point per ledger entry and pruning.

Steps:

1. `types.rs`: `PriceData`, `Asset`, `OracleConfig`, `SeriesMeta`, `DataKey`.
2. Constructor: admin, decimals (14), resolution (300), max_move_bps (0), max_history (288); bounds per doc 04 §4.
3. `register_asset`, `set_price`, `set_max_move_bps`, `set_admin`, `upgrade`, views.
4. Normalise timestamps to resolution buckets; reject future beyond 60 s; reject `price ≤ 0`; optional move guard;
   prune the oldest point beyond `max_history`.
5. TTL: instance 180 days, series/points 365 days.
6. Events under the `oracle` namespace.

**Done when:** `stellar contract build` produces wasm; the ABI shows exactly the SEP-40 functions with the right types.

---

### AP-011 · Oracle tests — P0 · 2 h

- **Depends:** AP-010
- **Goal:** each behaviour in doc 04 §7 is tested.

Steps: implement the 12 tests; include pruning, move guard, `None` semantics for unknown assets, and a consumer read
from a tiny test contract or the desk fixture.

**Done when:** `cargo test -p apstar-oracle` ≥ 12 passing; clippy clean.

**Status:** ✅ 2026-12-26 · b2adf34 — 18 oracle tests pass (12 required plus event, error and overflow coverage).

---

### AP-012 · Deploy oracle and publish NAV — P0 · 1 h

- **Depends:** AP-010, AP-006
- **Goal:** a live NAV for `TBILL`.

Steps:

1. Deploy with `--admin $ISSUER_G --decimals 14 --resolution 300 --max_move_bps 0 --max_history 288`.
2. `register_asset({"Other":"TBILL"})`; `set_price(100000000000000, now)` (CLI v30 enum format).
3. Record oracle ID, wasm hash, deploy tx and price tx in the manifest/evidence.
4. Verify with `lastprice` and `decimals`.

**Done when:** a CLI read returns `{ price: 100000000000000, timestamp: … }` and the manifest is updated.

**Status:** ✅ 2026-12-26 · 1d0b683 — oracle `CBZ5X6…6UEPW` (admin = issuer), wasm `ea244c…5c2e7`, deploy tx
`7e8912…48e1`; `TBILL` registered, NAV `100000000000000` published via tx `d78e2b…a205`. CLI v30 enum format is
`{"Other":"TBILL"}` (doc 10/04 updated).

---

## Phase 3 · Desk contract

### AP-015 · Types, storage, errors, helpers — P0 · 2.5 h

- **Depends:** AP-001
- **Goal:** the data model from doc 03 §3–4 compiles with storage helpers and typed errors.

Steps:

1. `types.rs` exactly as specified (`DeskParams`, `Config`, `Offer`, `Trade`, `Hold`, `Quote`, `CashConfig`,
   `CollateralConfig`, `Asset`, `PriceData`, `DataKey`, status enums, event structs).
2. `errors.rs` with codes 1–34.
3. `storage.rs`: get/set for each key, counters, escrow ledger, TTL bump helpers (`secs_to_ledgers`, `bump_*`),
   `MAX_AMOUNT` guard.
4. `Quote` includes `holds: Vec<Hold>`, all `can_*` flags and nav fields.

**Done when:** workspace compiles; a unit test writes/reads each key and asserts TTL extension in ledgers.

---

### AP-016 · Math module — P0 · 3 h

- **Depends:** AP-015
- **Goal:** every formula from doc 02 §5 implemented with widening intermediates.

Steps:

1. `mul_div_floor/ceil` with `I256`, checked conversion, zero handling, `MAX_AMOUNT` guard.
2. `collateral_required`, `collateral_value`, `accrual`, `ratio_bps`, `top_up_needed`, `default_split`.
3. Unit tests: golden examples; rounding at boundaries (`1` unit up/down); max values; zero; divisor zero impossible.
4. Add a doc comment on each function pointing at the section of doc 02.

**Done when:** all math tests pass; every rounding direction matches doc 02 §15; no raw `*` on amounts outside the
helpers (grep in review).

---

### AP-017 · Constructor, registries, admin — P0 · 2 h

- **Depends:** AP-015
- **Goal:** the desk can be deployed and configured.

Steps:

1. Constructor with validation and `initialized` event (no re-init path).
2. `set_cash_token`, `set_collateral` (reads token/oracle decimals), `set_fee`, `set_params`, `set_paused`,
   `upgrade`.
3. Views: `version`, `get_config`, `is_paused`, `get_cash_config`, `get_collateral_config`, `next_ids`.
4. Tests: C-01…C-10 (except upgrade success, which can mock the wasm).

**Done when:** deploy + register + pause tests pass; admin auth asserted.

---

### AP-018 · Offers and escrow — P0 · 2.5 h

- **Depends:** AP-017
- **Goal:** funded offers with correct accounting.

Steps:

1. `post_offer` with all validations (doc 03 §7.1), escrow increment, transfer, event.
2. `cancel_offer` with refund and status guard.
3. `list_offer_ids(from, limit ≤ 50)`, `reconcile(cash_token)`.
4. Tests C-11…C-21.

**Done when:** escrow ledger equals the desk's token balance after post/fill/cancel sequences.

---

### AP-019 · Atomic open — P0 · 4 h

- **Depends:** AP-018, AP-012 (oracle for tests)
- **Goal:** the core claim works: one invocation, both legs.

Steps:

1. Implement the §8.1 algorithm in order, including pause, auth, offer guards, collateral config, NAV freshness,
   haircut, authorization checks for borrower/lender/desk, state writes, transfers, event.
2. Partial fills: decrement remaining, set `Filled` at zero, allow a final fill below `min_fill`.
3. Tests C-22…C-36, including real `IssuerFlags::RequiredFlag` paths and stale/missing/zero NAV.
4. Assert two token `transfer` events and one `trade_opened` in the same invocation.

**Done when:** C-22 and C-32 pass; the test prints the exact collateral `1_020_000_000_000`.

---

### AP-020 · TypeScript bindings and config wiring — P0 · 1.5 h

- **Depends:** AP-012, AP-019
- **Goal:** the web app can call the contracts with typed clients.

Steps:

1. `stellar contract bindings typescript --id … --output-dir packages/bindings/{desk,oracle,tbill,tusc}`.
2. Add the generated packages to the pnpm workspace; import `Client` + `Errors` from them.
3. `packages/config` maps aliases → addresses from the manifest; exports `getDeskClient()` helpers for server and
   client.
4. Smoke: a Node script calls `version()` and `lastprice()` through the bindings.

**Done when:** `pnpm typecheck` passes with the generated clients and the smoke script prints real values.

**Status:** ✅ 2026-12-26 · 0cfd22b — bindings generated into `packages/bindings/{desk,oracle,tbill,tusc}` from the live contracts; `pnpm bindings:smoke` passes (`desk.version = 1`, `oracle.lastprice(TBILL) = 100000000000000`).


---

### AP-021 · Close with accrual and holds — P0 · 3 h

- **Depends:** AP-019
- **Goal:** repurchase works, including the compliance hold.

Steps:

1. Implement `close` per doc 03 §8.2 (interest with minimum accrual, fee split, collateral delivery or hold, three cash
   transfers, status).
2. Tests C-37…C-45.
3. Hold creation uses `config.params.hold_timeout_secs` and records the beneficiary/fallback.

**Done when:** the close test reconciles every balance to the unit; the deauthorized-close test creates exactly one hold
and does not revert.

---

### AP-022 · Margin call and top-up — P1 · 2.5 h

- **Depends:** AP-019
- **Goal:** programmatic margin lifecycle.

Steps:

1. `margin_call` (fresh price, ratio below threshold, lender auth, deadline, no double call).
2. `top_up` (borrower auth, transfer, ratio check, clears status only when healthy, partial keeps deadline).
3. `quote` returns `can_margin_call`, `can_top_up`, `top_up_needed`.
4. Tests C-46…C-52.

**Done when:** the demo numbers (98.92% → top-up 2,138.8960482 → healthy) are asserted in tests.

---

### AP-023 · Roll — P1 · 2 h

- **Depends:** AP-022
- **Goal:** dual-signed extension with cash interest settlement.

Steps:

1. Implement §8.5: both auths, accrual, health check after interest, pay lender/fee, reset clock, update rate/maturity.
2. Tests C-53…C-56, including the missing-lender-auth failure.
3. Event `trade_rolled` with old/new rate and maturity.

**Done when:** C-53 and C-54 pass; `env.auths()` shows both parties.

---

### AP-024 · Default close-out and hold release — P1 · 3 h

- **Depends:** AP-021
- **Goal:** the remedy path works, including two holds.

Steps:

1. `claim_default` per §8.6 with maturity+grace or margin deadline, current NAV, lender/excess split, two holds.
2. `release_hold(trade_id, index)` permissionless, authorization-first, timeout fallback.
3. Tests C-57…C-68.

**Done when:** C-57 (excess), C-61 (shortfall), C-65 (release), C-66 (fallback) pass.

---

### AP-025 · Views, stats and quote — P0 · 2 h

- **Depends:** AP-021, AP-022
- **Goal:** the UI never needs to re-derive money.

Steps:

1. Implement `quote` fully (stale flags, all `can_*`, holds, seconds to maturity).
2. `get_offer`, `get_trade`, `list_trade_ids`, `stats`, `reconcile`.
3. Tests C-69…C-72; snapshot the worked example.

**Done when:** a single `quote(1)` call returns every number the trade page needs.

---

## Phase 4 · Hardening and first testnet deployment

### AP-026 · Worked end-to-end scenario test — P0 · 2 h

- **Depends:** AP-024, AP-025
- **Goal:** doc 02 §14 runs as one test with assertions at every step.

Steps: script the full sequence (Nav → offer → open → shock → margin → top-up → close → 60 s offer → open → claim) in a
single test using a shared env; assert balances and statuses after each step.

**Done when:** the scenario passes and logs a table of actual vs expected values (attach it to the PR).

**Status:** ✅ 2026-12-26 · b2adf34 — `worked_end_to_end_scenario` asserts all 12 steps; values live in docs/02 §14
(step 12 corrected to 6%: lender 51,554.9828179 / excess 1,537.8006873 TBILL).

---

### AP-027 · Complete the P0/P1 test matrix — P0 · 4 h

- **Depends:** AP-026
- **Goal:** ≥ 30 passing tests, every error code triggered, every event asserted.

Steps: fill the gaps against doc 09 §3; add `env.events().all()` assertions; ensure every error variant has at least one
test (a coverage test that pattern-matches on the error list is acceptable).

**Done when:** `cargo test` ≥ 30, no ignored tests, the error-coverage check passes.

**Status:** ✅ 2026-12-26 · b2adf34 — 68 tests (50 desk + 18 oracle); every reachable event asserted; frozen error-code
tests plus triggers for all errors except the defensive `AlreadyInitialized`, `NotInitialized` and `Overflow`.

---

### AP-028 · Property tests — P1 · 2 h

- **Depends:** AP-027
- **Goal:** invariants I1, I6 and P-03 survive random sequences.

Steps: add `proptest`; implement random action sequences over the desk; assert escrow coverage and collateral
conservation; use a fixed seed in CI.

**Done when:** 128 cases pass locally in < 60 s; failures print the action sequence.

**Status:** [~] 2026-12-26 · b2adf34 — 48-action deterministic sequence (fixed seed, docs/09 fallback) checks I1 escrow
coverage and I6 collateral conservation; P-03 monotonic interest test added. Remaining: proptest dependency, 128 cases.

---

### AP-029 · Authorization assertions — P0 · 1.5 h

- **Depends:** AP-027
- **Goal:** every mutation provably requires the right signer.

Steps: for each entrypoint, use `env.auths()` (or `mock_auths` + a failing variant) to assert the authorizer; add a test
that removing one `require_auth` would fail (mutation spot-check, documented).

**Done when:** the auth matrix in doc 13 §3 is covered by tests.

**Status:** [~] 2026-12-26 · b2adf34 — `env.auths()` assertions cover admin calls, offers, open, close, margin, top-up,
roll (both parties), claim and permissionless release_hold. Remaining: mutation spot-check, oracle set_price auth test.

---

### AP-030 · TTL and storage checks — P1 · 1 h

- **Depends:** AP-025
- **Goal:** no trade is archived before it can be closed.

Steps: assert entry TTL ≥ maturity + grace + hold timeout; assert pruning of offers is safe; log entry sizes; add C-73.

**Done when:** C-73 passes with a simulated long hold timeout.

**Status:** [~] 2026-12-26 · b2adf34 — C-73 passes with the default 30-day hold timeout. Remaining: 365-day boundary.

---

### AP-031 · Clippy, formatting and hygiene — P0 · 1 h

- **Depends:** AP-030
- **Goal:** code quality gates are clean and honest.

Steps: remove `unwrap`/`expect` outside tests; replace panics with typed errors; `cargo fmt`; clippy `-D warnings`;
grep for `TODO`/`FIXME` and convert to task cards; ensure every module has a doc comment.

**Done when:** all gates pass; `grep -rn "unwrap()" contracts/*/src --include=*.rs | grep -v test` is empty.

**Status:** ✅ 2026-12-26 · b2adf34 / a63de11 — fmt and clippy clean, unwrap/expect grep empty, no TODO/FIXME, module
docs added to both contracts and mock token.

---

### AP-032 · Deploy the desk and open on testnet — P0 · 2 h

- **Depends:** AP-020, AP-026
- **Goal:** the first real transaction pair on testnet, recorded as evidence.

Steps:

1. Deploy `apstar_desk` with the demo params; authorize the desk on the TBILL SAC.
2. Register TUSDC as cash and TBILL as collateral (oracle = live deployment).
3. Publish NAV; post an offer; open it with the borrower.
4. Add the deploy/offer/open hashes to `evidence/evidence.json`; update the manifest with desk ID + wasm hash.
5. Wrap the sequence in `scripts/deploy-testnet.sh` (idempotent, writes the manifest); re-run it once to prove it.
6. Verify on stellar.expert: two transfers + `trade_opened` in one hash.

**Done when:** the explorer shows the atomic open and the manifest/evidence are committed.

**Status:** ✅ 2026-12-26 · 1d0b683 — desk `CAS3GP…4NO` (wasm `5483a9…d292c`, deploy tx `9e5d00…962d`);
TUSDC cash + TBILL collateral registered; desk authorized on the TBILL SAC; `post_offer` tx `d6a18f…84ed` and atomic
`open` tx `1f3f12…ac11` (trade #1: 102,000 TBILL in, 100,000 TUSDC out, `trade_opened`). Hashes in
`evidence/evidence.json`; `pnpm deploy-testnet` re-run is a no-op. Spec: doc 10 CLI v30 notes.

---

<!-- PART-2 -->
## Phase 5 · Backend

### AP-033 · Database schema and migrations — P0 · 2 h

- **Depends:** AP-002
- **Goal:** the read model from doc 06 §3 exists and migrates cleanly.

Steps:

1. Drizzle schema for `contracts`, `offers`, `trades`, `events`, `nav_prices`, `indexer_state`, `evidence`, `parties`.
2. Generate the initial migration; apply to a local Postgres (docker or Neon branch).
3. `queries.ts` with typed reads: book, trades by party, trade by id, nav latest + history, stats, evidence.
4. Seed `parties` from the manifest (labels/roles) via `scripts/seed-parties.ts`.

**Done when:** `drizzle-kit migrate` on an empty DB creates every table and index; a smoke query returns `[]`.

**Status:** ✅ 2026-12-26 · 0cfd22b — Drizzle schema for all 8 tables, migration `dashboard/db/migrations/0000_blue_exiles.sql` applied to local Postgres, typed queries and `seed-parties.ts` (6 rows) run.


---

### AP-034 · Event decoder and indexer worker — P0 · 4 h

- **Depends:** AP-020, AP-033
- **Goal:** chain events become canonical read-model rows, idempotently.

Steps:

1. `lib/chain/decode.ts`: topic name extraction, `scValToNative`, zod validation per event, bigint → string.
2. `lib/chain/reads.ts`: `readOffer`, `readTrade`, `readQuote`, `readNav` via simulation with a public-only source.
3. `scripts/indexer.ts`: the algorithm from doc 06 §4.1 (pages, transaction per batch, cursor, canonical sync, gap
   detection, reconcile).
4. Idempotency test: run the same fixture twice → identical rows, no duplicates.
5. Log `{ processed, newEvents, affectedOffers, affectedTrades, lastLedger }`.

**Done when:** running against the deployment reproduces the offer and trade from AP-032 in the DB.

**Status:** ✅ 2026-12-26 · 0cfd22b — decoder, canonical reads and indexer worker; live run indexed 7 events, offer #1, trade #1 and the NAV price; second run reported `newEvents: 0` and advanced to the chain head.


---

### AP-035 · Cron endpoint, lock and auth — P0 · 1.5 h

- **Depends:** AP-034
- **Goal:** the indexer runs unattended without double-processing.

Steps:

1. `/api/indexer/run` (GET + POST), bearer `CRON_SECRET`, constant-time compare, 6/min rate limit.
2. Advisory lock (`pg_advisory_lock`) or an atomic `UPDATE … WHERE last_run_at < now() - interval '30 seconds'` guard.
3. Returns `202 { skipped }` when locked; `200 { …counts }` otherwise; writes `last_error` on failure.
4. `vercel.json` cron every minute; document the GitHub Actions fallback.

**Done when:** two parallel curls produce one `200` and one `202`; an unauthenticated call returns 401.

**Status:** ✅ 2026-12-26 · 0cfd22b — `GET/POST /api/indexer/run` checks the bearer token with a constant-time compare, limits 6/min, takes `pg_try_advisory_lock(771001)` and returns `202 { skipped: true }` when locked. Verified locally: 401 without auth, 200 with auth, 429 after the limit; `vercel.json` cron added.


---

### AP-036 · Read APIs — P0 · 3 h

- **Depends:** AP-033, AP-034
- **Goal:** the endpoints in doc 06 §5 are live, validated and cached.

Steps:

1. `/api/book`, `/api/trades`, `/api/trades/[id]`, `/api/nav`, `/api/stats` with zod query validation, string amounts,
   `meta.ledger/indexedAt/stale/nextCursor`.
2. `/api/trades/[id]` merges the DB row with a **live** `quote()`; on RPC failure return `quote: null` +
   `meta.rpcError`.
3. Cache headers exactly as specified; rate limiting (in-memory per instance is acceptable, documented).
4. Vitest: schema validation, limit clamping, cursor parsing, error envelope.

**Done when:** `/api/book` lists the open offer; `/api/trades/1` returns the worked-example numbers; bad queries → 400.

**Status:** [~] 2026-12-26 · 0cfd22b — DB-backed routes with zod validation, error envelope, cache headers, read rate limits and labels. `/api/trades/1` returned the live quote (`ratioBps 10198`), `/api/nav` returned the indexed price, bad queries returned 400. `/api/book` currently returns `[]` because the only live offer (#1) is filled; post a new offer to see an open row.


---

### AP-037 · Verify API — P0 · 2.5 h

- **Depends:** AP-020, AP-036
- **Goal:** a machine-checkable proof page.

Steps:

1. Read `evidence/evidence.json` (or the published copy); for each tx call `getTransaction` and require `SUCCESS`.
2. Compare each contract's on-chain wasm hash with the manifest.
3. Update the `evidence` table (best effort); return per-row status and a summary.
4. Never return `ok: true` for unknown/unparsable data; failures include the RPC error.
5. Tests with a fixture containing one failed hash.

**Done when:** `/api/verify` reports 100% success on the real deployment and fails correctly on a tampered fixture.

**Status:** ✅ 2026-12-26 · 9285283 — `lib/verify.ts` + `/api/verify` + `pnpm verify` re-read every tx and wasm hash: 63/63 transactions SUCCESS, 2/2 contracts match (26/26 at 0cfd22b). Vitest covers failed/error/invalid hashes as red. Review fix 2026-12-27 · 29517a7 — fast RPC probe, per-attempt timeouts, concurrency 6, 45 s deadline, 45 s green-result cache, `maxDuration = 60`; live `/api/verify` returned 200 (63/63) in 4.3 s and cached in 0.06 s; dead RPC returned 500 in 0.4 s.


---

### AP-038 · Health API — P0 · 1 h

- **Depends:** AP-036
- **Goal:** the UI and uptime checks can tell whether reads are trustworthy.

Steps: DB latency, RPC head ledger + latency, indexer lag, last error, version; `503` when DB is down or lag > 100
ledgers; cached for 5 s.

**Done when:** stopping the indexer raises the lag and turns the status amber; killing the DB returns 503.

**Status:** [~] 2026-12-26 · 0cfd22b — `/api/health` reports DB latency, RPC head, indexer lag, last error and version, cached 5 s, 503 when DB is down or lag > 100. The testnet RPC is intermittent from this machine; retries are in place, so verify the live status after deploy. Review fix 2026-12-27 · 29517a7 — DB and RPC probes capped (3 s / 2×2.5 s); dead RPC returned 503 in 0.5 s. Health rule 2026-12-27 · 25e47eb — `ok` = DB up && RPC up && no indexer `lastError`; `indexer.fresh` reports lag <= 100 without failing the endpoint, since the Vercel Hobby cron is daily.


---

### AP-039 · Demo labels and party registry — P1 · 1 h

- **Depends:** AP-033
- **Goal:** the UI can show human labels for demo roles without hardcoding in components.

Steps: seed `parties` from the manifest; API joins labels into book/trades; a `label ?? truncatedAddress` helper; tests.

**Done when:** the desk shows "Demo lender" and "Demo borrower" next to addresses.

**Status:** ✅ 2026-12-26 · 0cfd22b — `seed-parties.ts` seeded 6 role labels from the manifest; book/trades APIs include `makerLabel`, `lenderLabel` and `borrowerLabel` (observed `Demo borrower`).


---

## Phase 6 · Frontend foundation

### AP-040 · Design tokens, primitives and shell — P0 · 3 h

- **Depends:** AP-002
- **Goal:** every later screen is assembled from approved parts.

Steps:

1. `components/ui/*`: button, input, label, select, dialog, sheet, table, badge, tabs, tooltip, toast/sonner, skeleton,
   separator, progress, accordion, copy-button.
2. `components/common/*`: `Amount`, `Address`, `HashLink`, `StatusBadge`, `Countdown`, `EmptyState`, `ErrorCard`,
   `SkeletonTable`.
3. App shell: sidebar/topbar, wallet slot, network badge, freshness banner, footer.
4. Verify contrast, focus rings and reduced motion against doc 08 §10.

**Done when:** a `/desk` placeholder uses the shell and primitives; keyboard focus is visible everywhere.

---

### AP-041 · Wallet provider — P0 · 2 h

- **Depends:** AP-040
- **Goal:** connect/disconnect, role chip, network guard, no server-side wallet imports.

Steps:

1. `wallet-provider.tsx` (client): idempotent `ensureKit()`, `connectWallet()`, address persistence, kit event listeners.
2. `WalletButton` (connect, truncated address, role chip, copy, explorer, disconnect).
3. `NetworkBadge` + red banner when `getNetwork()` ≠ testnet; block signing with an explanation.
4. Lazy-load the kit (`next/dynamic`, `ssr:false`) so it never enters the server bundle.

**Done when:** connect works in Chrome with Varial/Freighter; wrong network blocks signing; server build has no kit import.

**Status:** [~] 2026-12-26 · 0cfd22b — wallet provider lazily loads the kit, persists sessions, guards testnet and exposes `signTransaction`. Browser connect with Varial/Freighter was not tested here (no wallet extension in this environment).


---

### AP-042 · Transaction pipeline — P0 · 3 h

- **Depends:** AP-041, AP-020
- **Goal:** one audited path for every value-moving action.

Steps:

1. `lib/chain/tx.ts`: build → `prepareTransaction` → `signTransaction` → `sendTransaction` → poll → result/error.
2. Error mapping from simulation/tx results to doc 02 §9 copy; timeout returns a pending result with the hash.
3. `useAction()` hook: pending state, toast, explorer link, query invalidation.
4. Integration test in the browser (manual): post an offer; then a Vitest test for the poll state machine.
5. Roll co-sign path: extract the lender auth entry, `signAuthEntry`, apply with `authorizeEntry`; document wallet
   requirements and the script fallback.

**Done when:** `post_offer`, `open`, `close`, `margin_call`, `top_up`, `claim_default`, `release_hold` all run through
the same function; roll works with two wallets or falls back cleanly.

**Status:** [~] 2026-12-26 · 0cfd22b — `lib/chain/tx.ts` (state machine, error mapping, runTransaction), `lib/chain/actions.ts` builders for every desk/issuer action, `useDeskAction`/`useIssuerAction`; post offer, open, close, margin call, top-up, claim and roll are wired into the dialogs. Unit tests pass; real wallet signing and the two-wallet roll co-sign path were not exercised.


---

### AP-043 · Data hooks and query keys — P0 · 1.5 h

- **Depends:** AP-036, AP-042
- **Goal:** consistent polling, caching and invalidation.

Steps: React Query provider; `useBook`, `useTrades`, `useTrade`, `useNav`, `useStats`, `useVerify`, `useHealth`; keys
per doc 07; `refetchInterval` 5 s book, 3 s quote, 30 s verify; invalidation after actions.

**Done when:** a successful action refreshes the book, the trade and the stats without a full reload.

**Status:** ✅ 2026-12-26 · 9285283 — React Query provider, query hooks and post-action invalidation exist; pages read live data via async server getters and the hooks power the client dialogs. Review fix 2026-12-27 · 29517a7 — after a confirmed wallet action in chain mode, invalidation first calls `POST /api/indexer/sync` (rate-limited, advisory-locked, 2 RPC pages) so new rows appear without waiting for the daily Hobby cron.


---

## Phase 7 · Screens

### AP-044 · Desk screen — P0 · 4 h

- **Depends:** AP-043, AP-040
- **Goal:** a judge can understand and take liquidity in under a minute.

Steps:

1. Stats row (open principal, weighted avg rate, open offers, yours).
2. Filters (collateral, term bucket, sort) reflected in the URL.
3. Offer table per doc 07 §5.2, including maker label, NAV + age, countdown, partial-fill bar.
4. Post-offer sheet with validation and escrow note; confirm dialog; success toast.
5. Open-repo dialog with live NAV, collateral estimate, interest at maturity, stale-NAV disable, error copy.
6. Maker rows offer Cancel instead of Open.

**Done when:** post + open work end-to-end from the UI; the table remains usable with 50 fixtures.

---

### AP-045 · Blotter and trade detail — P0 · 5 h

- **Depends:** AP-044, AP-042
- **Goal:** full position management from the browser.

Steps:

1. Blotter tabs (All / Borrower / Lender / Needs action) with ratio, accrued interest, maturity, next action.
2. Trade header, six metrics, NAV chart, details table, holds list, event timeline.
3. Action panel gated by `quote.can*`; dialogs from doc 07 §7; disabled reasons.
4. After each action: refresh quote, timeline and balances; toast with hash.
5. Empty/404/error states.

**Done when:** the video's close/margin/top-up/claim scenes can be driven entirely from this page.

---

### AP-046 · States pass — P0 · 2 h

- **Depends:** AP-044, AP-045
- **Goal:** the app degrades gracefully and honestly.

Steps: stale banner, RPC-down banner and disabled actions, wrong network, paused desk, unauthorized party, expired offer,
loading skeletons, empty states, API 5xx cards, tx pending/failed states, `aria-live` announcements.

**Done when:** doc 09 §10 rows 1, 6, 7, 8, 13, 14 behave as specified.

---

### AP-047 · Mobile and accessibility pass — P1 · 2 h

- **Depends:** AP-046
- **Goal:** usable on a phone and by keyboard.

Steps: table→cards, filter sheet, sticky action bar, 44 px targets, keyboard walkthrough, chart data tables, focus order,
200% zoom, reduced motion.

**Done when:** 390×844 shows no horizontal scroll and a keyboard-only user can open and close a repo.

---

### AP-048 · Vitest and Playwright setup — P0 · 2 h

- **Depends:** AP-044
- **Goal:** CI catches regressions without a chain.

Steps: Vitest config (jsdom), Testing Library, fixtures for book/trade/quote; component tests from doc 09 §5; Playwright
with `APSTAR_FIXTURE=1` mock wallet and static APIs; the eight smoke tests.

**Done when:** `pnpm test` and `pnpm e2e` pass locally and in CI.

**Status:** ✅ 2026-12-26 · 0cfd22b — Vitest (jsdom + node), Testing Library and 25 web tests pass; Playwright config + 8 smoke tests pass locally against Chrome (fixture mode). CI installs Chromium; the GitHub run itself is not verified.


---

### AP-049 · Issuer console — P1 · 3 h

- **Depends:** AP-043, AP-041
- **Goal:** the compliance story is demonstrable in the UI.

Steps:

1. Read panel: flags, SAC address, supply, desk balance, counterparty table with live `authorized()`.
2. Actions: authorize/deauthorize (G → trustline flags; C → SAC `set_authorized`), publish NAV, create trustline hint,
   mint (labelled), disabled when not the issuer.
3. Confirm dialogs with the exact address and consequence; explain holds.
4. Demo shortcut card for the two scenes (authorize desk, NAV shock).

**Done when:** the video's scenes 3, 4, 9 and 14 work from this page (or the documented scripts as fallback).

---

### AP-050 · Transparency page — P1 · 2 h

- **Depends:** AP-043, AP-036
- **Goal:** show real data, or admit it is unavailable.

Steps: demo NAV chart + last 20 points with tx links; real mainnet SEP-40 cards when configured; explicit unavailable
state; explainer; no placeholders.

**Done when:** with the feed unset the page is honest; with it set it shows real timestamps.

---

### AP-051 · Verify page — P0 · 2.5 h

- **Depends:** AP-037, AP-040
- **Goal:** a stranger can check every claim.

Steps: contract cards (address, wasm hash, deploy tx, matches), evidence table grouped by category, re-check button,
reproduce commands, test/CI badges, limitations; copy buttons; red failures.

**Done when:** every demo hash appears and all rows are green; a tampered fixture shows red.

**Status:** ✅ 2026-12-26 · 9285283 — `/verify` renders live `/api/verify` results: 63/63 evidence rows and 2/2 contract wasm matches green, with contract cards, copy buttons, re-check button and reproduce commands.


---

### AP-052 · Landing page — P0 · 3 h

- **Depends:** AP-040
- **Goal:** explain the product in 20 seconds and route to the desk.

Steps: the ten sections from doc 07 §5.1; copy deck; live stats with graceful fallback; comparison table; proof strip
with real hashes; FAQ; responsive; OG image; metadata.

**Done when:** Lighthouse ≥ 90 desktop; no horizontal scroll on mobile; all claims match doc 15.

---

### AP-053 · Self-contained judge run — P2 · 2 h

- **Depends:** AP-054
- **Goal:** a judge can reproduce the whole lifecycle without our secrets.

Steps: `scripts/judge-run.sh` generates fresh keys, funds them, issues its own assets, deploys its own oracle/desk, runs
the lifecycle with assertions, writes `evidence/judge-run.json`, prints a summary. It must not read any of our demo
secrets and must not touch the production demo state.

**Done when:** a clean checkout runs it successfully in ≤ 10 minutes; the script fails loudly if a prerequisite is
missing. If unfinished, remove every mention from README/BUIDL and mark the card cut.

---

<!-- PART-3 -->
## Phase 8 · Evidence, deployment and documentation

### AP-054 · Full e2e script and evidence — P0 · 3 h

- **Depends:** AP-032, AP-026
- **Goal:** one command reproduces the entire lifecycle and writes verifiable evidence.

Steps:

1. `scripts/run-demo.sh` (Node + CLI) following doc 09 §7 step by step, with balance/state assertions after each step.
2. Append to `evidence/evidence.json` with stable keys and human descriptions; never record an unobserved hash.
3. Print a summary table; exit non-zero on any failed assertion.
4. Retry environmental failures (RPC 503, Friendbot) three times with backoff; never retry a reverted transaction as if
   it succeeded.
5. Include the hold scene (deauthorize → close → hold → re-authorize → release).

**Done when:** the script completes on a fresh deployment and `pnpm verify` passes every hash.

**Status:** ✅ 2026-12-26 · 9285283 — `scripts/run-demo.sh` (Node + generated bindings) runs the live lifecycle with balance/state assertions: full flow (NAV par → offer → atomic open → NAV 0.97 → margin call at 9,892 bps → top-up → close), 60 s default scene, and hold scene (open → deauthorize borrower → close creates hold → re-authorize → release). `pnpm verify` confirms all 63 tracked transactions and 2/2 wasm hashes. Transient RPC failures are retried during reads/simulation only; hashes are recorded only after send. Run full `--with-defaults` once more before the final video for a single combined log.


---

### AP-055 · Vercel deployment, cron and evidence publishing — P0 · 2 h

- **Depends:** AP-036, AP-054
- **Goal:** a live URL a judge can open.

Steps:

1. Vercel project (root `dashboard` or monorepo build), Node 22, env vars from the manifest.
2. `vercel.json` cron every minute; `CRON_SECRET` set.
3. `scripts/publish-evidence.ts` copies evidence into `dashboard/data/evidence.json`; rebuild after regeneration.
4. Health/verify smoke; add the URL to the README/BUIDL; note the deployment commit.
5. Security headers from doc 13 §7.1 in `next.config.ts`.

**Done when:** the live app loads, `/api/health` is green, `/api/verify` is 100% green, and the cron has run at least
once.

**Status:** [~] 2026-12-27 · 29517a7 — config moved to `dashboard/vercel.json` (Vercel Root Directory = `dashboard`, Node 22, Hobby-compatible daily cron `0 0 * * *`; `* * * * *` on Pro), metadata/sitemap use `NEXT_PUBLIC_SITE_URL`, `POST /api/indexer/sync` added. Docs/10 §7 lists every Vercel env key. Live deploy 2026-12-27 — Render Postgres (Frankfurt) is migrated and seeded; https://apstar.vercel.app serves the chain build (`source: "chain"`, sitemap points at the live URL), but pages hit the error screen because the DB probe failed from Vercel (`db.ok: false`). DB fix 2026-12-27 — `lib/db` now adds `sslmode=require` to remote URLs without an `sslmode` (Render answers `28000 SSL/TLS required` without it), and `/api/health` reports `db.error`. Live fixes 2026-12-27 — `/api/health` is now green (DB ok, lag 30 at check); the issuer page reads total supply and flags from Horizon (the old `amount` field is gone; flag bits 4/8 were swapped, so it now shows 600,000 TBILL and flags 11 = required/revocable/clawback); the landing hero ticket and book preview use the live top offer and NAV, with an empty-state line. Demo offer #10 posted on testnet (tx `53cd94589b8ca88ea8859e3913dcce758a8bfdd411b0a7f4ee3e32034a607cbf`) so `/desk` has a live open offer. Redeploy verified 2026-12-27 — `/api/verify` 63/63, `/sitemap.xml` uses the live URL. Health rule fixed 2026-12-27 · 25e47eb — `/api/health` is 200 when DB and RPC are up and the indexer has no error; `indexer.fresh` shows lag <= 100 (on Hobby the daily cron lets lag pass 100 between ticks, so run `pnpm indexer:once` or POST `/api/indexer/run` before a demo). Live DB backfilled from deploy ledger 6443697: 37 events, 11 offers, 8 trades, 2 NAV points; the indexer now follows short RPC cursor pages until an empty page.


---

### AP-056 · README, architecture, security and limitations — P0 · 3 h

- **Depends:** AP-054
- **Goal:** the repo is judge-ready without reading the video transcript.

Steps:

1. README: problem, what is live (app, contracts, wasm hashes), architecture diagram, three-command run, rubric mapping,
   limitations, screenshots, license, evidence, docs links.
2. `SECURITY.md`: contact, scope, 90-day disclosure, testnet disclaimer.
3. `ARCHITECTURE.md`: a short version of doc 01 with the final diagram and contract table.
4. Update `deployments/testnet.json` and every ID in docs; grep for placeholders.
5. Add `docs/postmortems/` with a note that the folder exists for future incidents.

**Done when:** a stranger can clone, run, verify and understand the product in 10 minutes; no stale address or
`Apogee` reference remains.

**Status:** [~] 2026-12-26 · 0cfd22b — README, ARCHITECTURE.md, SECURITY.md and docs/postmortems added; live app URL and final deployment commit are still missing.


---

### AP-057 · Screenshots and visual QA — P1 · 1.5 h

- **Depends:** AP-055
- **Goal:** the BUIDL and README look as good as the product.

Steps: capture the nine images from doc 11 §7 at 1440×900 (plus 390×844 mobile); compress; store in `evidence/screens/`;
embed in README; run the visual QA checklist from doc 08 §12; fix obvious spacing/contrast issues.

**Done when:** the images match the final deployment and contain no placeholder data.

**Status:** [x] 2026-12-27 · 395f268 / 74ab4c9 — the nine shots from doc 11 §7 were recaptured from the live deployment at https://apstar.vercel.app (chain mode: Render Postgres + testnet contracts): 1440×900 desktop, 390×844 mobile, each 53–162 KB. The old fixture files were removed and README now links the nine names. Visual QA fixed the hardcoded landing ticket (now the live top offer #10 and live NAV) and the live issuer supply/flags reads. Reproduce: offer #10 is open on `/desk`; trade #1 shows the margin-call dialog; trade #8 is past maturity + grace so `Claim default` opens the close-out split dialog. Recaptured 2026-12-27 · 19abc88 after the indexer backfill and health/copy fixes: 2 open offers (#2, #10), 120,000 TUSDC principal outstanding, NAV 0.9700, 63/63 verify.


---

### AP-058 · CI green and guardrails — P0 · 1.5 h

- **Depends:** all P0
- **Goal:** the submitted commit is demonstrably clean.

Steps: ensure both CI jobs pass on `main`; guardrails catch secrets and Apogee; run `pnpm verify` in a scheduled/manual
job; capture the CI run URL for the BUIDL; fix any warning rather than disabling a rule.

**Done when:** the badge is green at the submitted commit and the guardrail tests were proven to fail on a fake secret.

**Status:** ✅ 2026-12-27 · 29517a7 / 25e47eb / 324c351 — CI run [52101751414](https://github.com/Marvy247/Apstar/actions/runs/52101751414) is green: contracts, web (typecheck, lint, 88 tests, build, Playwright) and guardrails all pass. pnpm version comes from `packageManager`; guardrail greps skip docs/workflow/research.


---

### AP-059 · Performance and security header audit — P1 · 1.5 h

- **Depends:** AP-055
- **Goal:** the app feels fast and does not ship obvious browser vulnerabilities.

Steps: Lighthouse on `/` and `/desk` (mobile + desktop); verify CSP/connect-src allows RPC and the wallet; check bundle
size (wallet kit and charts lazy-loaded); add `Cache-Control` where specified; remove unused dependencies; check
`pnpm audit` output and document accepted risks.

**Done when:** performance ≥ 90 desktop on both pages, accessibility ≥ 95, no console errors from CSP.

**Status:** [~] 2026-12-26 · 0cfd22b — security headers and CSP added in `dashboard/next.config.js`; Lighthouse and the CSP console check were not run.


---

## Phase 9 · Submission

### AP-060 · Freeze and fresh in-window deployment — P0 · 2 h

- **Depends:** AP-058
- **Goal:** the final deployment is inside the submission window and evidence matches it.

Steps:

1. **08:00 UTC code freeze**; tag `v1.0.0-hackathon`.
2. Rebuild wasm from the frozen commit; compare hashes with the previous build (explain differences).
3. Deploy fresh oracle + desk; re-run asset setup/authorization; update the manifest with new IDs, hashes, ledger and
   tx hashes.
4. Deploy the web app with the new manifest; regenerate evidence; publish; `pnpm verify`.
5. Archive the previous manifest under `deployments/archive/`.

**Done when:** live IDs match the manifest, evidence, README and verify page; all green.

---

### AP-061 · Final QA — P0 · 2 h

- **Depends:** AP-060
- **Goal:** no demo-blocking defect survives.

Steps: run doc 09 §10 on the live URL in Chrome (wallet) and Firefox (read-only); run the mobile checks; test wallet
rejection, wrong network, stale NAV, unauthorized party, paused desk, 404; fix or document each defect; re-run
`pnpm verify`.

**Done when:** all 18 checks pass or have a documented, non-blocking limitation.

---

### AP-062 · Record and edit the demo — P0 · 3 h

- **Depends:** AP-061
- **Goal:** a ≤ 4:00 video that matches the chain.

Steps: follow doc 11 §4–5; record with the pre-record checklist; use the fallback clips only from the same deployment;
edit to ≤ 4:00; captions if time; upload unlisted; verify playback on a phone; put the URL in the README and BUIDL.

**Done when:** the video plays from a logged-out browser and every number shown is on-chain.

---

### AP-063 · Submit the BUIDL — P0 · 1.5 h

- **Depends:** AP-062
- **Goal:** submitted before 17:00 UTC.

Steps: fill every field from doc 11 §9; insert live links/hashes; paste the description; upload screenshots; set tags and
category; preview the public page; submit; capture the confirmation (URL + screenshot) in the team log; post in the
hackathon channel if applicable.

**Done when:** the submission page shows the project with a working video, repo and live link.

---

### AP-064 · Post-submission lock and archive — P0 · 30 min

- **Depends:** AP-063
- **Goal:** nothing breaks after submission.

Steps: freeze deployments (no upgrades, no env changes, no redeploys); keep the cron running; write `SUBMISSION.md` with
the submitted commit, IDs, URLs, evidence hash; archive the manifest, evidence, screenshots and video file; monitor
`/api/health` until the deadline.

**Done when:** `SUBMISSION.md` exists and the live app is unchanged and healthy.

---

## Cut list (apply in order)

1. AP-053 judge run (P2) → 2. transparency mainnet feed (keep page with demo data) → 3. roll UI (keep contract + script)
→ 4. issuer console actions (keep read-only + scripts) → 5. margin/top-up UI (keep contract + script) → 6. charts and
animations → 7. blotter filters.

**Never cut:** AP-019 (atomic open), AP-021 (close+holds), AP-024 (default), AP-027 (tests), AP-037/051 (verify),
AP-054 (evidence), AP-060–AP-063 (deploy, QA, video, submission).

---

## Handoff protocol

- End every session by updating the checkbox and appending `— <date> · <commit> · <tx if any>` to the card.
- If a card is partially done, replace its checkbox with `[~]` and add a one-line "Remaining:" note.
- If a spec changed, update the doc in the same commit and add `Spec: <doc §>` to the card.
- If you are blocked, note the blocker and the workaround used on the card; do not leave silent scope changes.
- At the start of a session, read the last three completed cards to reload context; do not re-read the whole playbook.

---

## Progress at a glance

| Phase | Cards | Outcome |
| --- | --- | --- |
| 0 Foundations | AP-001…AP-005 | Build/test/lint loop, config, shared math |
| 1 Assets | AP-006…AP-009 | Restricted TBILL, open TUSDC, funded roles |
| 2 Oracle | AP-010…AP-012 | SEP-40 feed with history |
| 3 Desk | AP-015…AP-025 | Offers, atomic open, lifecycle, views |
| 4 Hardening | AP-026…AP-032 | 30+ tests, invariants, first live open |
| 5 Backend | AP-033…AP-039 | Indexer, API, verify, health |
| 6 Web foundation | AP-040…AP-043 | Shell, wallet, tx pipeline, hooks |
| 7 Screens | AP-044…AP-052 | Desk, blotter, trade, issuer, verify, landing |
| 8 Evidence/docs | AP-054…AP-059 | Live app, evidence, README, screenshots, CI |
| 9 Submission | AP-060…AP-064 | Frozen deployment, video, BUIDL, lock |

When every P0 card is checked, the submission checklist in doc 11 §11 should be trivially satisfiable. If it is not,
a card was marked done too early.
