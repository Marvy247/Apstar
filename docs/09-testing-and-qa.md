# 09 · Testing and QA

**Status:** ✅ frozen · **Owner:** QA + contracts · **Depends on:** `02`, `03`, `06`, `07`

Code quality is 20 of 100 judging points, and "working product" is 30. Tests are not a chore here; they are the
difference between a demo that survives a judge clicking around and one that does not. This document defines **what is
tested, how, and what must be green before submission**.

Non-negotiable gates:

```
cargo test --workspace                    ≥ 30 tests, all pass
cargo clippy --workspace -- -D warnings   zero warnings
cargo fmt --all -- --check                clean
pnpm typecheck && pnpm lint && pnpm test && pnpm build   clean
pnpm verify                               every evidence hash SUCCESS
```

---

## 1. Test pyramid

| Layer | Tool | Scope | Speed | Runs |
| --- | --- | --- | --- | --- |
| Contract unit/property | `cargo test` + `soroban-sdk/testutils` | Every function, every error, invariants | seconds | Every commit / CI |
| Shared logic | Vitest | Formatting, estimate math, error mapping, zod | ms | Every commit / CI |
| Component | Vitest + Testing Library | Tables, dialogs, disabled states, copy | ms | Every commit / CI |
| Browser smoke | Playwright | Navigation, dialogs, empty/error states, verify page | ~30 s | Every commit / CI |
| Chain e2e | `scripts/run-demo.sh` (Node + CLI) | Full lifecycle on testnet, evidence generation | ~2 min | Manual + pre-submit |
| Evidence verification | `pnpm verify` | Re-read every hash and wasm hash | ~20 s | Pre-submit + scheduled CI |
| Manual QA | Human | Wallet flows, visual QA, video rehearsal | ~1 h | Before recording |

Testnet e2e is **not** in the push CI: it needs funded secrets, and flaky RPC would block merges. It runs on
`workflow_dispatch` and before every deployment.

---

## 2. Contract test fixtures

```rust
// src/test.rs (excerpt)
use soroban_sdk::testutils::{Address as _, IssuerFlags, Ledger};
use soroban_sdk::{token, Address, Env};
use crate::{ApstarDesk, ApstarDeskClient, DeskParams};

const DAY: u64 = 86_400;

struct Fixture {
    env: Env,
    desk: Address,
    client: ApstarDeskClient<'static>,
    cash: Address,
    cash_sac: token::StellarAssetClient<'static>,
    cash_tok: token::TokenClient<'static>,
    collateral: Address,
    coll_sac: token::StellarAssetClient<'static>,
    coll_tok: token::TokenClient<'static>,
    oracle: Address,
    admin: Address,
    issuer: Address,
    lender: Address,
    borrower: Address,
    fee_recipient: Address,
}

fn setup() -> Fixture { /* registers oracles, tokens, desk; sets issuer flags; mints; authorizes */ }

fn params() -> DeskParams {
    DeskParams {
        max_nav_age_secs: 129_600,
        grace_secs: 60,
        margin_deadline_secs: 3_600,
        hold_timeout_secs: 2_592_000,
        min_accrual_secs: DAY,
        min_principal: 100_000_000,
    }
}
```

Requirements for the fixture:

- Use the **real SAC** (`env.register_stellar_asset_contract_v2(issuer)`) and set
  `IssuerFlags::RequiredFlag | RevocableFlag` so authorization paths are real.
- Authorize the desk, lender and borrower explicitly after registration; mint balances with
  `StellarAssetClient::mint`.
- Use the real `apstar_oracle` contract (registered in the same env) and `set_price` through its admin auth, or a
  dedicated mock that returns fixed `PriceData`. Prefer the real oracle for interface coverage; add one mock for
  "returns None" cases.
- Advance time with `env.ledger().with_mut(|l| l.timestamp = …)`; never sleep.
- Use `env.mock_all_auths()` only where auth is not the subject; auth tests use `env.mock_auths(&[...])` or
  `try_*` with `env.auths()` assertions.
- Deterministically compute expected amounts with the doc 02 formulas in the test, not with magic constants (except the
  golden worked-example values, which are magic on purpose).

---

## 3. Contract test matrix

Priority: **P0** = required for submission; **P1** = required if the feature ships (margin/roll/hold); **P2** = nice.

### 3.1 Setup and admin

| ID | Test | P | Asserts |
| --- | --- | --- | --- |
| C-01 | `constructor_stores_config` | P0 | admin, fee, params, counters = 0, `version() == 1` |
| C-02 | `constructor_rejects_fee_too_high` | P0 | `FeeTooHigh` |
| C-03 | `constructor_rejects_bad_bounds` | P0 | `InvalidParam` for each bad param |
| C-04 | `set_cash_reads_decimals` | P0 | stored decimals = token decimals; event |
| C-05 | `set_cash_requires_admin` | P0 | unauth → `Error(Auth, …)` / `Unauthorized` |
| C-06 | `set_collateral_reads_decimals_and_oracle` | P0 | stored token/oracle/decimals/nav_decimals |
| C-07 | `set_collateral_rejects_bad_haircut_bounds` | P0 | maintenance > haircut, haircut > 9000 → `InvalidParam` |
| C-08 | `set_collateral_requires_admin` | P0 | auth failure |
| C-09 | `pause_blocks_only_new_risk` | P1 | post/open/roll → `Paused`; close/top_up/claim/release succeed |
| C-10 | `upgrade_requires_admin` | P2 | auth failure; event on success (mock wasm) |

### 3.2 Offers

| ID | Test | P | Asserts |
| --- | --- | --- | --- |
| C-11 | `post_offer_escrows_cash` | P0 | maker balance −P; desk balance +P; `Escrowed(cash) == P`; `offer_posted` |
| C-12 | `post_offer_rejects_unregistered_cash` | P0 | `CashNotEligible` |
| C-13 | `post_offer_rejects_unregistered_collateral` | P0 | `CollateralNotEligible` |
| C-14 | `post_offer_rejects_haircut_above_max` | P0 | `HaircutTooHigh` |
| C-15 | `post_offer_rejects_expired_expiry` | P0 | `ExpiryInPast` |
| C-16 | `post_offer_rejects_term_bounds` | P0 | `TermOutOfBounds` for 59 s and 366 days |
| C-17 | `post_offer_rejects_zero_principal` / `below_min` | P0 | `InvalidAmount` |
| C-18 | `post_offer_rejects_same_token` | P0 | `SameToken` |
| C-19 | `cancel_offer_refunds_remaining` | P0 | exact refund; escrow decremented; status `Cancelled` |
| C-20 | `cancel_offer_requires_maker` | P0 | `Unauthorized` |
| C-21 | `cancel_filled_offer_reverts` | P0 | `OfferClosed` |

### 3.3 Open (atomic DvP)

| ID | Test | P | Asserts |
| --- | --- | --- | --- |
| C-22 | `open_is_atomic_dvp` | P0 | borrower −102,000 TBILL +100,000 TUSDC; desk +102,000 TBILL −100,000 TUSDC; trade fields; **one** invocation; two transfer events |
| C-23 | `open_collateral_matches_worked_example` | P0 | `collateral_amount == 1_020_000_000_000` at NAV 1.0, 2% haircut |
| C-24 | `open_rounds_collateral_up` | P0 | with NAV 1.0003 the result is `ceil`; result × NAV ≥ P × 1.02 |
| C-25 | `open_requires_borrower_auth` | P0 | `env.auths()` contains borrower for desk + token invocations |
| C-26 | `open_rejects_min_fill` | P0 | `MinFillNotMet` |
| C-27 | `open_rejects_over_remaining` | P0 | `InsufficientEscrow` |
| C-28 | `open_rejects_expired_offer` | P0 | `OfferExpired` at `now == expiry` |
| C-29 | `open_rejects_stale_nav` | P0 | age = max + 1 → `StalePrice`; age = max → succeeds |
| C-30 | `open_rejects_missing_price` | P0 | unregistered asset → `NoPrice` |
| C-31 | `open_rejects_non_positive_price` | P0 | `PriceNotPositive` |
| C-32 | `open_rejects_unauthorized_borrower` | P0 | SAC `RequiredFlag` + borrower not authorized → `CounterpartyNotAuthorized` |
| C-33 | `open_rejects_unauthorized_desk` | P0 | desk not authorized → `CounterpartyNotAuthorized` |
| C-34 | `open_rejects_unauthorized_lender` | P0 | lender deauthorized → `CounterpartyNotAuthorized` |
| C-35 | `open_partial_fill_then_filled` | P1 | remaining decremented; final fill sets `Filled`; a later open → `OfferClosed` |
| C-36 | `open_rejects_contract_token_without_authorized` | P2 | mock token without `authorized` → treated as unrestricted (documented fail-open) |

### 3.4 Accrual and close

| ID | Test | P | Asserts |
| --- | --- | --- | --- |
| C-37 | `interest_one_day_matches_example` | P0 | `145_833_333` |
| C-38 | `interest_seven_days_matches_example` | P0 | `1_020_833_333` |
| C-39 | `close_pays_principal_interest_fee` | P0 | borrower pays debt; lender +interest−fee; fee recipient +fee; collateral returned; status `Closed` |
| C-40 | `close_before_min_accrual_pays_one_day` | P0 | elapsed 10 s → interest as 1 day |
| C-41 | `close_early_is_allowed` | P0 | before maturity succeeds |
| C-42 | `close_after_maturity_is_allowed_before_claim` | P1 | succeeds in grace window |
| C-43 | `close_requires_borrower` | P0 | lender cannot close |
| C-44 | `close_twice_reverts` | P0 | second call `TradeNotOpen` |
| C-45 | `close_with_deauthorized_borrower_creates_hold` | P1 | no revert; `holds[0].beneficiary == borrower`; collateral stays in desk |

### 3.5 Margin, top-up, roll

| ID | Test | P | Asserts |
| --- | --- | --- | --- |
| C-46 | `margin_call_when_below_threshold` | P1 | status `MarginCalled`; deadline = now + cfg; ratio in event = 9,892 |
| C-47 | `margin_call_rejects_healthy` | P1 | `MarginHealthy` |
| C-48 | `margin_call_twice_reverts` | P1 | `MarginCallActive` |
| C-49 | `margin_call_requires_lender` | P1 | `Unauthorized` |
| C-50 | `top_up_restores_health` | P1 | status `Open`, deadline 0, collateral increased, event ratio ≈ 10,100 |
| C-51 | `top_up_partial_keeps_deadline` | P1 | status stays `MarginCalled`; deadline unchanged |
| C-52 | `top_up_zero_reverts` | P1 | `InvalidAmount` |
| C-53 | `roll_requires_both_auths` | P1 | `env.auths()` has borrower + lender; missing lender → auth failure |
| C-54 | `roll_settles_interest_and_resets_clock` | P1 | lender +interest−fee; fee recipient +fee; `last_accrual_ts = now`; `interest_paid` updated |
| C-55 | `roll_updates_rate_and_maturity` | P1 | new rate, `maturity = now + term` |
| C-56 | `roll_rejects_unhealthy` | P1 | `MarginUnhealthy` |

### 3.6 Default

| ID | Test | P | Asserts |
| --- | --- | --- | --- |
| C-57 | `claim_after_maturity_plus_grace` | P1 | status `Defaulted`; lender gets `ceil(debt/NAV)`; borrower gets excess |
| C-58 | `claim_before_grace_reverts` | P1 | `GraceNotElapsed` / `NotMature` |
| C-59 | `claim_after_margin_deadline` | P1 | succeeds from `MarginCalled` |
| C-60 | `claim_before_margin_deadline_reverts` | P1 | `MarginDeadlineNotPassed` |
| C-61 | `claim_shortfall_caps_lender` | P1 | lender gets all collateral, shortfall recorded, no negative amounts |
| C-62 | `claim_requires_lender` | P1 | `Unauthorized` |
| C-63 | `claim_twice_reverts` | P1 | `TradeNotOpen` |

### 3.7 Holds and views

| ID | Test | P | Asserts |
| --- | --- | --- | --- |
| C-64 | `release_hold_before_auth_reverts` | P1 | `HoldNotReady` |
| C-65 | `release_hold_after_auth_delivers` | P1 | balance + amount; hold removed; `fallback_used = false` |
| C-66 | `release_hold_after_timeout_uses_fallback` | P1 | advance ledger past timeout; delivered to fallback |
| C-67 | `release_hold_unknown_index_reverts` | P1 | `NoHold` |
| C-68 | `two_holds_on_default_when_both_unauthorized` | P2 | `holds.len() == 2`; independent release |
| C-69 | `quote_matches_worked_example` | P0 | all fields from §5.9; `can_*` flags |
| C-70 | `quote_flags_stale_nav` | P0 | `nav_stale = true`, `can_margin_call = false` |
| C-71 | `list_ids_bounded` | P1 | `limit = 1000` returns ≤ 50 |
| C-72 | `reconcile_matches_escrow` | P0 | `(balance, escrowed)` equality after post/fill/cancel |
| C-73 | `trade_ttl_outlives_hold` | P1 | entry live after maturity + hold timeout (I13) |

### 3.8 Property and fuzz

| ID | Test | P | Asserts |
| --- | --- | --- | --- |
| P-01 | `escrow_coverage` | P0 | Random sequence of post/open/cancel keeps `balance(desk) ≥ Escrowed` for each token (I1) |
| P-02 | `collateral_conservation` | P0 | For random terminal paths, `lender_share + excess == collateral_amount` and nothing is minted (I6) |
| P-03 | `interest_monotonic` | P1 | For `t2 ≥ t1`, `interest(t2) ≥ interest(t1)`; zero at elapsed 0 with `min_accrual = 0` |
| P-04 | `no_panic_on_extremes` | P1 | Amounts near `MAX_AMOUNT`, zero-ish values, max bps → typed errors, never panic |

Use `proptest` (dev-dependency) with 64–128 cases per run and a fixed seed in CI for reproducibility. If `proptest`
adds too much time, keep P-01/P-02 with a deterministic pseudo-random sequence.

**Minimum count:** the P0 list alone is 30+ tests. Do not delete P0 tests to save time; delete P2 tests instead.

---

## 4. Shared logic tests (Vitest)

| File | Cases |
| --- | --- |
| `packages/shared/amount.test.ts` | parse/format 7 and 14 decimals; no precision loss; trailing zeros; very large values; locale separators |
| `packages/shared/math.test.ts` | `collateralRequired`, `interest`, `fee`, `ratio`, `topUpNeeded`, `defaultSplit` reproduce doc 02 §5.9 exactly (same integers) |
| `packages/shared/errors.test.ts` | every code 1–34 maps to the specified copy; unknown code falls back |
| `packages/shared/schemas.test.ts` | API payload parsing; rejects missing/negative amounts; string amounts only |
| `dashboard/lib/format.test.ts` | address truncation, hash truncation, countdown (`in 2d 3h`, `matured 4m ago`), UTC timestamps |
| `dashboard/lib/tx.test.ts` | error mapping from simulation/tx results; poll state machine (NOT_FOUND → SUCCESS / FAILED / timeout) |

Golden values (copy from doc 02 §5.9): collateral `1_020_000_000_000`; 1-day interest `145_833_333`; fee `14_583_333`;
7-day interest `1_020_833_333`; ratio at 0.97 `9_892`; top-up `21_388_960_482`.

---

## 5. Component tests

| Component | Cases |
| --- | --- |
| `OfferTable` | renders rows; empty state; stale NAV chip; action disabled for non-borrower; maker sees Cancel |
| `OpenRepoDialog` | computes 102,000 collateral from 100,000 + 2% + NAV 1.0; disables CTA on stale NAV; shows error copy for `CounterpartyNotAuthorized` |
| `RatioGauge` | healthy/warning/danger thresholds; accessible label includes ratio and threshold |
| `ActionPanel` | shows exactly the actions allowed by `quote.can*`; disabled reason text present |
| `EventTimeline` | newest first; explorer link href; payload disclosure toggles |
| `IssuerCounterpartyTable` | G vs C action label (`Set trustline flag` vs `Set authorized`); read-only without issuer wallet |
| `VerifyTable` | failed row renders red + error; summary counts match |

Use `@testing-library/react` + `jsdom`. No snapshot tests for whole pages (brittle); assert text and roles.

---

## 6. Playwright smoke

`dashboard/e2e/smoke.spec.ts`, against `next start` with a **fixture mode** (`APSTAR_FIXTURE=1`) that serves static API
JSON and a mock wallet injected by the test:

1. Landing renders H1 and the three stats; CTA navigates to `/desk`.
2. Desk renders 2 fixture offers; filter by term hides one; empty filter shows the empty state.
3. Open dialog shows `102,000.0000000 TBILL` for 100,000 TUSDC at 1.0000/2%.
4. Stale-NAV fixture disables the CTA and shows the stale copy.
5. Trade page shows ratio gauge, timeline, and only the allowed actions.
6. Issuer page is read-only without the issuer wallet; shows a warning banner.
7. Verify page shows 14 rows, all green, and the copy buttons work.
8. Mobile viewport (390×844): desk table becomes cards; no horizontal overflow.

Do **not** sign or submit in Playwright. Chain behaviour is covered by contract tests + the e2e script.

---

## 7. Chain e2e script

`scripts/run-demo.sh` (Node + generated bindings) runs the entire lifecycle on testnet and appends to `evidence/evidence.json`. Use `--offer-only` to seed one open offer, `--hold-only` to replay only the hold scene, or `--with-defaults` to include the default and hold scenes.
It must be idempotent enough to re-run: it creates fresh offers and trades each time, and uses ledger timestamps as keys.

| Step | Action | Assertion |
| --- | --- | --- |
| 1 | Verify flags, balances, authorizations | fail with the exact missing prerequisite |
| 2 | Publish NAV 1.0000 | `lastprice` returns it |
| 3 | Post offer 100,000 @ 5.25%, 2%, 7d | offer is Open with principal remaining 100,000 |
| 4 | Open 100,000 as borrower | collateral `1.02e12`; borrower cash +100,000; **both transfers in one tx** |
| 5 | Publish NAV 0.97 | `lastprice` = 0.97 |
| 6 | Margin call | `quote().ratio_bps < 10_100` (observed 9,892 bps after live accrual); status `MarginCalled` |
| 7 | Top up 2,138.8960482 TBILL | ratio ≥ 10_100; status `Open` |
| 8 | Close | balances reconcile to the unit; status `Closed` |
| 9 | Post a 60 s offer, open, wait 130 s, claim | status `Defaulted`; lender + collateral, borrower + excess |
| 10 | Open a new trade, deauthorize borrower, close it | hold created; re-authorize; release | 
| 11 | Run `pnpm verify` | all hashes SUCCESS |

The script prints a summary table and exits non-zero on any assertion failure. Every hash is written with a human key and
a one-line description for the verify page.

**Failure policy:** if a step fails for an environmental reason (RPC 503, Friendbot down, transient `fetch failed` /
`Account not found` from the RPC getLedgerEntries path), retry with backoff up to 20 times, then fail with the response
body. Never mark evidence as success if the tx did not succeed. The script sets `NODE_OPTIONS=--dns-result-order=ipv4first`
and retries only the read/simulation phase, never a transaction that may already be submitted.

---

## 8. CI

`.github/workflows/ci.yml`:

```yaml
name: ci
on:
  push: { branches: [main] }
  pull_request:
  workflow_dispatch:

jobs:
  contracts:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: dtolnay/rust-toolchain@stable
        with: { targets: wasm32v1-none, components: rustfmt, clippy }
      - uses: Swatinem/rust-cache@v2
      - run: cargo fmt --all -- --check
      - run: cargo clippy --workspace --all-targets -- -D warnings
      - run: cargo test --workspace --locked
      - run: stellar contract build   # needs stellar-cli installed; cache the binary
      - run: sha256sum target/wasm32v1-none/release/*.wasm

  web:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v4
        with: { version: 10 }
      - uses: actions/setup-node@v4
        with: { node-version: 22, cache: pnpm }
      - run: pnpm install --frozen-lockfile
      - run: pnpm typecheck
      - run: pnpm lint
      - run: pnpm test -- --run
      - run: pnpm build
        env:
          DATABASE_URL: postgres://user:pass@localhost:5432/apstar
          NEXT_PUBLIC_NETWORK: testnet
      - run: pnpm exec playwright install --with-deps chromium
      - run: pnpm e2e

  guardrails:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: no secrets in repo
        run: |
          ! git grep -nE 'S[A-Z2-7]{55}' -- . ':!pnpm-lock.yaml'
          ! git grep -nE 'DATABASE_URL=postgres://[^ ]+@[^l]' -- . ':!.env.example'
      - name: no Apogee leftovers
        run: '! git grep -ni "apogee" -- . ":!README.md" ":!docs/README.md" ":!docs/00-product-vision.md" ":!docs/15-glossary-and-references.md"'
```

Optional scheduled job (nightly / manual): `pnpm verify` against the deployed evidence, plus an `/api/health` probe.
Store `CRON_SECRET` only as a repository secret for the fallback indexer workflow.

---

## 9. Coverage and quality targets

| Area | Target |
| --- | --- |
| Contract lines (excluding generated/glue) | ≥ 90% via `cargo llvm-cov` (optional in CI) |
| `math.rs` | 100% branch coverage (it is the money) |
| Every error variant | at least one test that triggers it |
| Every event | at least one test asserting it was emitted (via `env.events().all()`) |
| Shared logic | ≥ 95% lines |
| Flaky tests | zero tolerated; fix or delete with a note |

Static hygiene:

- `#![deny(clippy::arithmetic_side_effects)]` is too strict for this codebase; instead forbid raw `*` on amounts by
  convention and review every arithmetic line in `math.rs`.
- No `unwrap()`/`expect()` outside tests and provably-safe constants.
- No `panic!` for user input; typed errors only.
- TypeScript `strict: true`, no `any` in `lib/chain/**`; `unknown` + zod at boundaries.
- ESLint: `@typescript-eslint/no-floating-promises`, `no-console` for app code (allow `warn`/`error` in server scripts).

---

## 10. Manual QA script (before recording)

Run in Chrome with Varial/Freighter on testnet; repeat read-only checks in Firefox.

| # | Check | Expected |
| --- | --- | --- |
| 1 | Fresh load, wallet disconnected | All pages readable; actions prompt connect |
| 2 | Connect wallet | Address + role chip; no console errors |
| 3 | Wrong network | Red banner; signing blocked |
| 4 | Post an offer | Confirm dialog shows exact escrow; tx succeeds; book updates ≤ 60 s (or after refresh) |
| 5 | Open a repo | Collateral/interest numbers; two transfer events in one hash |
| 6 | Reject a signature | Neutral toast; no state change; button re-enabled |
| 7 | Stale NAV | CTA disabled with age and reason |
| 8 | Unauthorized borrower | Clear error + issuer console link |
| 9 | Margin call → top up | Ratios update; deadlines visible |
| 10 | Close | Correct balances; explorer link works |
| 11 | Default path | Payout split matches preview |
| 12 | Deauthorize → hold | Hold card appears; release after re-auth |
| 13 | Pause (admin) | Book reads "new risk paused"; close still works |
| 14 | Indexer stopped | Stale banner; actions still simulate against chain |
| 15 | Mobile 390×844 | No overflow; actions reachable |
| 16 | Keyboard only | Desk → dialog → cancel → trade → close dialog, all reachable |
| 17 | Verify page | 100% green; re-check works; commands copy |
| 18 | 404 | `/trades/99999` shows not-found with link to blotter |

Record any defect as a task card immediately; do not "remember" it.

---

## 11. Release checklist (testing)

- [ ] `cargo test` ≥ 30 passing, including all P0 and (if shipped) P1 tests.
- [ ] `cargo clippy -D warnings`, `cargo fmt --check` clean.
- [ ] `pnpm test`, `pnpm typecheck`, `pnpm lint`, `pnpm build` clean.
- [ ] Playwright smoke green in CI.
- [x] `scripts/run-demo.sh` completed end-to-end on testnet (full flow, default scene, hold scene); `evidence.json` has 63 verified hashes (2026-12-26).
- [x] `pnpm verify` returns 0 failures (63/63 transactions, 2/2 wasm).
- [ ] Manual QA script executed; defects fixed or documented in limitations.
- [ ] No secret, no Apogee reference, no placeholder address in the build.
- [ ] CI badge green at the submitted commit.
