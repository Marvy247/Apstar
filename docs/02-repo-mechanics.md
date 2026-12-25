# 02 · Repo mechanics, math and constants

**Status:** ✅ frozen. **This document is normative.** If code disagrees with it, the code is wrong (or this file is
updated in the same commit, with a note in `14-build-playbook.md`).

Every number, rounding direction, error code and state transition used by the contracts, API, UI and tests comes from
here. Do not re-derive math inside components or route handlers: use `packages/shared` and the contract's `quote()`.

---

## 1. Repo primer (for builders who have never traded one)

A **repurchase agreement (repo)** is a collateralised loan with a legal twist: the cash borrower *sells* securities to
the cash lender and simultaneously agrees to buy them back later at a slightly higher price. Economically it is a
secured, fixed-term, fixed-rate loan; legally it is a sale and repurchase, which is why it survives insolvency and is
the instrument institutions use to finance bond inventories.

| Term | Meaning in Apstar |
| --- | --- |
| **Repo / open** | Borrower delivers collateral to the desk, receives cash. Both legs in one transaction |
| **Repurchase / close** | Borrower repays principal + interest, receives the same collateral back |
| **Principal** | Cash lent, in TUSDC base units |
| **Rate** | Annualised simple interest, basis points, actual/360 day count |
| **Term** | Seconds from open to maturity (1 minute – 365 days) |
| **Haircut / initial margin** | Extra collateral above the loan: 2% haircut means 102 of collateral per 100 of cash |
| **Maintenance margin** | Ratio at which the lender may issue a margin call (e.g. 1% coverage above debt) |
| **Margin call** | Formal demand for more collateral, with a deadline |
| **Top-up** | Borrower supplies additional collateral to restore the ratio |
| **Roll** | Both parties agree to extend maturity at a new rate; accrued interest is paid in cash |
| **Close-out / default** | After maturity + grace (or a missed margin deadline), the lender takes collateral worth the debt at NAV; any excess returns to the borrower |
| **Compliance hold** | Delivery deferred because the recipient is not currently authorised by the issuer |

**Repo vs a lending pool, in one line:** a pool has an open-ended loan priced by utilisation and ended by a liquidator; a
repo has a fixed term, a fixed rate, a known counterparty and a contractual close-out.

---

## 2. Roles

| Role | On-chain identity | Can do | Cannot do |
| --- | --- | --- | --- |
| **Admin** | `Config.admin` (deployer) | Register cash/collateral, set fee recipient, set params, pause new risk, upgrade | Move escrow, move collateral, seize funds, bypass auth |
| **Lender / maker** | `Offer.maker`, `Trade.lender` | Post offer (escrow cash), cancel unfilled remainder, margin call, claim default, co-sign roll | Take the borrower's collateral before a valid close-out |
| **Borrower / taker** | `Trade.borrower` | Open against an offer, close early, top up, co-sign roll | Cancel a lender's offer, extend without the lender |
| **Issuer / transfer agent** | SAC admin (classic account) | `set_authorized(addr, bool)`, set flags, mint in demo | Change trade terms; move desk escrow |
| **Oracle admin** | `apstar_oracle` admin | Publish NAV with timestamp | Change desk terms |
| **Anyone** | — | Read state, `release_hold` when eligible | Everything else |

---

## 3. Units, precision and representation

| Quantity | Unit | Decimals | Example |
| --- | --- | --- | --- |
| Cash amount | TUSDC base units | 7 | `1_000_000_000_000` = 100,000.0000000 TUSDC |
| Collateral amount | TBILL base units | 7 | `1_020_000_000_000` = 102,000.0000000 TBILL |
| NAV price | integer | 14 (read from oracle, not assumed) | `100_000_000_000_000` = 1.0000 |
| Rate, haircut, maintenance, fee | basis points | 0 | `525` = 5.25% |
| Time | Unix seconds, UTC | 0 | `maturity_ts` |
| Ratios returned by `quote()` | basis points | 0 | `10_200` = 102.00% |

Rules:

- All amounts are `i128` and MUST be positive for value-moving parameters (`> 0`).
- `nav_decimals` is read once at collateral registration from `oracle.decimals()` and stored in
  `CollateralConfig.nav_decimals`. Never hardcode 14 in the desk.
- Token decimals are read at registration (`TokenClient::decimals()`) and stored. Supported range `0..=18`.
- **Never** use floating point on-chain or for any value that is signed by a user. The UI may use `Number` only for
  display after converting from a `bigint` string.
- API and JSON transport amounts as **decimal strings**, never JS numbers (`"1000000000000"`).

---

## 4. State machines

### 4.1 Offer

```mermaid
stateDiagram-v2
    [*] --> Open: post_offer (cash escrowed)
    Open --> Open: open() partial fill (remaining > 0)
    Open --> Filled: open() consumes remaining
    Open --> Cancelled: cancel_offer (refund remaining)
    Open --> Expired: now ≥ expiry_ts (derived, not stored)
    Filled --> [*]
    Cancelled --> [*]
    Expired --> [*]
```

| Field | Type | Notes |
| --- | --- | --- |
| `id` | `u64` | Monotonic from 1 |
| `maker` | `Address` | Lender; auth on post/cancel |
| `cash_token` | `Address` | Must be a registered cash token |
| `collateral_token` | `Address` | Must be registered with an oracle |
| `principal_max` | `i128` | Original size |
| `principal_remaining` | `i128` | Decremented by each fill |
| `min_fill` | `i128` | Smallest acceptable single fill (0 allowed) |
| `rate_bps` | `u32` | Annualised, ≤ `MAX_RATE_BPS` |
| `haircut_bps` | `u32` | ≤ collateral `max_haircut_bps` |
| `term_secs` | `u64` | Copied into each trade |
| `expiry_ts` | `u64` | Offer cannot be filled at/after this time |
| `status` | `OfferStatus` | `Open`, `Cancelled`, `Filled` |
| `posted_ts` | `u64` | For sorting |

`Expired` is **derived** (`status == Open && now >= expiry_ts`) so no one has to crank a transaction to expire offers.
`cancel_offer` on an expired offer still works and refunds the remainder.

### 4.2 Trade

```mermaid
stateDiagram-v2
    [*] --> Open: open()
    Open --> MarginCalled: margin_call() and ratio < required
    MarginCalled --> Open: top_up() restores ratio
    MarginCalled --> MarginCalled: margin_call() again (idempotent-ish, refreshes deadline? NO — see §4.4)
    Open --> Closed: close()
    MarginCalled --> Closed: close() before deadline or after
    Open --> Defaulted: claim_default() after maturity + grace
    MarginCalled --> Defaulted: claim_default() after margin deadline
    Closed --> Closed: release_hold() when delivery was held
    Defaulted --> Defaulted: release_hold() when delivery was held
```

| Field | Type | Notes |
| --- | --- | --- |
| `id` | `u64` | Monotonic from 1 |
| `offer_id` | `u64` | Provenance |
| `lender` / `borrower` | `Address` | Parties |
| `cash_token` / `collateral_token` | `Address` | Copied from offer |
| `principal` | `i128` | Fixed at open |
| `collateral_amount` | `i128` | Grows on top-up |
| `rate_bps` | `u32` | Fixed until a roll |
| `haircut_bps` | `u32` | Initial margin used at open |
| `nav_open` | `i128` | NAV at open (audit trail) |
| `nav_decimals` | `u32` | Stored at open so a config change cannot alter the meaning of a trade |
| `open_ts` | `u64` | Accrual start |
| `last_accrual_ts` | `u64` | Reset on roll |
| `maturity_ts` | `u64` | `open_ts + term_secs`, replaced on roll |
| `status` | `TradeStatus` | `Open`, `MarginCalled`, `Closed`, `Defaulted` |
| `margin_deadline_ts` | `u64` | Set by `margin_call`; 0 when healthy |
| `interest_paid` | `i128` | Cumulative cash interest paid (close + rolls) |
| `fee_paid` | `i128` | Cumulative desk fee paid |
| `holds` | `Vec<Hold>` (0..=2) | Deliveries deferred because a recipient is unauthorised |
| `closed_ts` | `u64` | 0 until terminal |

### 4.3 Hold

```rust
pub struct Hold {
    pub beneficiary: Address,   // intended recipient
    pub fallback: Address,      // original owner; receives after timeout
    pub amount: i128,           // collateral units held
    pub since: u64,             // ledger timestamp
    pub timeout_secs: u64,      // from Config at creation (default 30 days)
    pub reason: HoldReason,     // DeliveryUnauthorized
}
```

A terminal transition can produce **two** deliveries (lender's close-out share and the borrower's excess), so a trade can
carry **up to two holds**, each released independently by index. Cash is never held: cash transfers either succeed or the
whole transaction reverts.

### 4.4 Transition guards

| Transition | Guard | Error |
| --- | --- | --- |
| `open` | offer exists, `status == Open`, `now < expiry_ts`, `principal_remaining ≥ principal ≥ min_fill` | `OfferNotFound`, `OfferClosed`, `OfferExpired`, `InsufficientEscrow`, `MinFillNotMet` |
| `open` | collateral registered, cash registered, tokens differ | `CollateralNotEligible`, `CashNotEligible`, `InvalidParam` |
| `open` | NAV present, `price > 0`, `now - price.ts ≤ max_nav_age_secs` | `NoPrice`, `PriceNotPositive`, `StalePrice` |
| `open` | haircut ≤ registered max | `HaircutTooHigh` |
| `open` | both parties authorised on the collateral SAC when it is a SAC | `CounterpartyNotAuthorized` |
| `close` | `status ∈ {Open, MarginCalled}` | `TradeNotOpen` |
| `close` | `now ≥ open_ts` (trivially true) | `InvalidParam` |
| `margin_call` | status `Open` only; ratio below threshold | `TradeNotOpen`, `MarginHealthy` |
| `margin_call` | caller is lender | `Unauthorized` |
| `top_up` | status `MarginCalled`; amount > 0 | `TradeNotOpen`, `InvalidAmount` |
| `roll` | status `Open` or `MarginCalled`; both auth; healthy after interest | `TradeNotOpen`, `MarginUnhealthy` |
| `claim_default` | status `Open` and `now ≥ maturity_ts + grace_secs`; or status `MarginCalled` and `now ≥ margin_deadline_ts` | `NotMature`, `GraceNotElapsed`, `MarginDeadlineNotPassed`, `InvalidStatus` |
| `release_hold(trade_id, index)` | trade has a hold at `index`; recipient authorised, or timeout elapsed | `NoHold`, `HoldNotReady` |
| `post_offer` | not paused; tokens registered; params in bounds; cash transfer succeeds | `Paused`, `InvalidParam`, `CashNotEligible` |
| paused | `post_offer`, `open`, `roll` blocked; `close`, `top_up`, `claim_default`, `release_hold` allowed | `Paused` |

`margin_call` **does not extend** an existing deadline (no evergreen calls). A second call while already
`MarginCalled` reverts `MarginCallActive`.

---

## 5. Math (normative)

### 5.1 Helpers

All multiplications that can overflow `i128` MUST go through a widening helper. Use `soroban_sdk::I256` (CAP-82 checked
256-bit math) for the intermediate product and convert back with bounds checking:

```rust
/// ceil(a * b / c), a,b,c > 0. Returns Err(MathOverflow) if the result exceeds i128.
fn mul_div_ceil(a: i128, b: i128, c: i128) -> Result<i128, Error>;
/// floor(a * b / c), a,b ≥ 0, c > 0.
fn mul_div_floor(a: i128, b: i128, c: i128) -> Result<i128, Error>;
```

Implementation notes:

- Convert with `I256::from_i128`, multiply with checked ops, divide by `I256::from_i128(c)`, then `to_i128()`.
- For `ceil`, add `c - 1` to the numerator **before** dividing. Guard `a == 0 || b == 0` → 0.
- Reject any amount greater than `MAX_AMOUNT = 10^34` at entry (`InvalidAmount`) to keep every downstream product inside
  `I256` and to keep the UI sane.

### 5.2 Collateral required at open

Let:

- `P` = principal (cash base units)
- `h` = `haircut_bps`
- `N` = NAV price, `nd` = NAV decimals
- `dc` = collateral decimals, `dk` = cash decimals

```
collateral_units = ceil( P * (10_000 + h) * 10^nd * 10^dc  /  (10_000 * N * 10^dk) )
```

Rounding **up** protects the lender. If the result is 0 → `InvalidAmount`.

### 5.3 Collateral value

```
collateral_value_in_cash = floor( collateral_units * N * 10^dk / (10^nd * 10^dc) )
```

Used for display, margin checks and close-out sizing. Floor is conservative for the lender's ratio check (a smaller
value triggers a call slightly earlier — acceptable and safe).

### 5.4 Interest (actual/360, simple, minimum one day)

```
elapsed       = max(now - last_accrual_ts, min_accrual_secs)      // default 86_400
interest      = floor( principal * rate_bps * elapsed / (10_000 * 31_104_000) )
fee           = floor( interest * fee_bps / 10_000 )
lender_interest = interest - fee
debt          = principal + interest                              // what the lender is owed
```

`31_104_000 = 360 × 86_400`. Interest never compounds inside a trade; a roll pays it out and resets the clock. The
minimum accrual is a configurable `min_accrual_secs` (default one day) so that a same-block open/close still pays the
lender a day of interest and cannot be used to wash fees.

### 5.5 Margin ratio

```
required_value = ceil( debt * (10_000 + maintenance_bps) / 10_000 )
ratio_bps      = floor( collateral_value_in_cash * 10_000 / debt )
healthy        = collateral_value_in_cash >= required_value
```

`maintenance_bps` comes from the collateral registry (default 100 = 1% coverage). The initial haircut is separate and
always ≥ maintenance (enforced at registration and at `post_offer`).

### 5.6 Top-up required

```
required_value           = ceil( debt * (10_000 + maintenance_bps) / 10_000 )          // cash units
required_collateral_units = ceil( required_value * 10^nd * 10^dc / (N * 10^dk) )
top_up_needed             = max(0, required_collateral_units - collateral_units)
```

`quote()` returns `top_up_needed`. The UI pre-fills the top-up dialog with this value, rounded up to 7 decimals.

> **Why two steps:** a single `ceil(debt × 1.01 / 0.97)` can land one unit short after the desk floors the collateral
> value, leaving the trade "topped up but still unhealthy". The two-step form guarantees
> `floor(required_collateral_units × N / 10^nd) ≥ required_value`, and the test asserts exactly that. Never collapse
> the two ceilings.

### 5.7 Close-out (default) split

```
lender_units  = min( collateral_units, ceil( debt * 10^nd * 10^dc / (N * 10^dk) ) )
borrower_units = collateral_units - lender_units
```

- The lender receives collateral worth at least the debt (rounding up), capped at what exists.
- The borrower receives the excess.
- If the collateral is worth less than the debt, the lender takes all of it and the shortfall is **unsecured and
  unrecoverable**; the event records it (`shortfall`). No debt remains on-chain.
- On default, `fee = 0`: the desk only earns a fee on cash interest actually collected.

### 5.8 Roll

```
interest, fee = accrual(principal, rate_bps, last_accrual_ts → now)
require collateral_value >= ceil(debt * (10_000 + maintenance) / 10_000)   // after interest is notionally paid
pay lender_interest and fee in cash
rate_bps = new_rate_bps
maturity_ts = now + new_term_secs
last_accrual_ts = now
```

`principal` does **not** change (ADR-010). Both signatures required.

### 5.9 Worked example (the demo numbers — use these in UI copy and tests)

Setup: `P = 100,000 TUSDC (1e12)`, `h = 200` (2%), `N = 1.0000 (1e14)`, `rate = 525`, `fee_bps = 1_000`,
`maintenance = 100`, all token decimals 7.

| Quantity | Computation | Result |
| --- | --- | --- |
| Collateral at open | `ceil(1e12 × 10200 / 10000)` | **102,000.0000000 TBILL** (`1.02e12`) |
| Interest, 1 day | `floor(1e12 × 525 × 86400 / (1e4 × 31,104,000))` | **14.5833333 TUSDC** (`145,833,333`) |
| Fee, 1 day | `floor(145,833,333 × 1000 / 10000)` | **1.4583333 TUSDC** (`14,583,333`) |
| Lender interest, 1 day | `145,833,333 − 14,583,333` | **13.1250000 TUSDC** (`131,250,000`) |
| Debt, 1 day | `1e12 + 145,833,333` | **100,014.5833333 TUSDC** |
| Interest, 7 days | `floor(1e12 × 525 × 604800 / (1e4 × 31,104,000))` | **102.0833333 TUSDC** (`1,020,833,333`) |
| Collateral value at NAV 0.97 | `floor(1.02e12 × 0.97)` | **98,940.0000000 TUSDC** |
| Ratio at NAV 0.97 | `floor(98,940 × 10,000 / 100,014.5833333)` | **98.92%** (9,892 bps, measured against debt) |
| Required value (1% coverage) | `ceil(debt × 1.01)` | **101,014.7291667 TUSDC** |
| Top-up needed | `ceil(required_value / 0.97) − collateral` (see §5.6) | **≈ 2,138.8960482 TBILL** (`21,388,960,482` units) |
| After top-up collateral | `1,041,388,960,482` | **104,138.8960482 TBILL** |
| Default close-out **after the top-up** (collateral `1,041,388,960,482`) | `ceil(debt / 0.97)` | lender gets **103,107.8178694 TBILL**; borrower excess **1,031.0781788 TBILL** |

Without the top-up, defaulting on the original `1,020,000,000,000` collateral transfers all of it to the lender and
records a **shortfall of 1,107.8178694 TBILL**.

`quote()` at open with these inputs returns `{ ratio_bps: 10_200, healthy: true, top_up_needed: 0 }`.

---

## 6. Constants and configuration

### 6.1 Compile-time constants

| Name | Value | Meaning |
| --- | --- | --- |
| `BPS_DENOM` | `10_000` | Basis points |
| `SECONDS_PER_YEAR_ACTUAL_360` | `31_104_000` | Day-count denominator |
| `DAY_SECS` | `86_400` | Minimum accrual default |
| `MIN_TERM_SECS` | `60` | Shortest trade (demo-friendly) |
| `MAX_TERM_SECS` | `31_536_000` | 365 days |
| `MAX_RATE_BPS` | `10_000` | 100% APR ceiling |
| `MAX_FEE_BPS` | `5_000` | Desk fee ≤ 50% of interest |
| `MAX_HAIRCUT_BPS` | `9_000` | 90% absolute ceiling |
| `MAX_AMOUNT` | `10^34` | Entry guard for every amount |
| `MAX_ORACLE_AGE_CEIL` | `604_800` | Admin cannot set `max_nav_age_secs` above 7 days |
| `CONTRACT_VERSION` | `1` | Returned by `version()` |

### 6.2 Constructor parameters

| Param | Type | Default (demo) | Bounds |
| --- | --- | --- | --- |
| `admin` | `Address` | deployer | must sign in future admin calls |
| `fee_bps` | `u32` | `1_000` | ≤ `MAX_FEE_BPS` |
| `fee_recipient` | `Address` | demo desk treasury | any |
| `max_nav_age_secs` | `u64` | `129_600` (36 h) | 60 … `MAX_ORACLE_AGE_CEIL` |
| `grace_secs` | `u64` | `3_600` (1 h); demo uses `60` | 0 … 30 days |
| `margin_deadline_secs` | `u64` | `3_600` | 60 … 30 days |
| `hold_timeout_secs` | `u64` | `2_592_000` (30 days) | 1 h … 365 days |
| `min_accrual_secs` | `u64` | `86_400` | 0 … 30 days (0 disables the minimum) |
| `min_principal` | `i128` | `100_000_000` (10 TUSDC) | > 0 |

### 6.3 Per-collateral registration

| Field | Type | Notes |
| --- | --- | --- |
| `token` | `Address` | SAC or contract token |
| `oracle` | `Address` | SEP-40 feed |
| `asset` | `Asset` | `Asset::Stellar(token)` for SACs, `Asset::Other(Symbol)` otherwise |
| `decimals` | `u32` | From the token |
| `nav_decimals` | `u32` | From the oracle |
| `maintenance_bps` | `u32` | ≥ 1, ≤ `max_haircut_bps` |
| `max_haircut_bps` | `u32` | ≤ `MAX_HAIRCUT_BPS` |
| `max_nav_age_secs` | `u64` | Optional per-collateral override; 0 = use global |
| `enabled` | `bool` | Admin can disable **new** opens; existing trades unaffected |

### 6.4 Per-cash-token registration

| Field | Type | Notes |
| --- | --- | --- |
| `token` | `Address` | SAC (demo TUSDC) or Circle testnet USDC later |
| `decimals` | `u32` | From the token |
| `enabled` | `bool` | Blocks new offers/opens only |

---

## 7. Oracle policy

1. **Read interface.** Only SEP-40 calls: `lastprice(asset) -> Option<PriceData>` and `decimals() -> u32`.
2. **Freshness.** A price is usable when `now ≥ price.timestamp` and `now - price.timestamp ≤ max_age` where
   `max_age = collateral.max_nav_age_secs` if set, else `Config.max_nav_age_secs`.
3. **Future timestamps** (`price.timestamp > now`) are rejected as `StalePrice` (clock skew or a misbehaving feed).
4. **Non-positive prices** are rejected (`PriceNotPositive`).
5. **Fail closed** for risk-increasing actions: `open`, `margin_call`, `roll`, `claim_default`, `quote()`'s margin
   verdict. `close` (repayment) never needs a price: the borrower can always settle the debt.
6. **No price is stored on the trade** except `nav_open` (audit); margin and close-out use the *current* price.
7. **One feed per collateral**, registered by the admin. Swapping the demo oracle for RedStone/Reflector is a
   `set_collateral` call with a different address, not a code change.
8. **Display** shows price, timestamp, age and staleness. The UI MUST NOT hide age behind a tooltip.

---

## 8. Compliance policy

### 8.1 Checks

| Point | Check | On false |
| --- | --- | --- |
| `open` | `authorized(borrower)` and `authorized(desk)` and `authorized(lender)` (when the collateral is a SAC) | `CounterpartyNotAuthorized` |
| delivery (`close`, `claim_default`, excess) | `authorized(recipient)` | create `Hold`, do not revert |
| cancellation/refund | cash only, no collateral | no check |

`authorized(addr)` is called through `token::StellarAssetClient::new(&env, &collateral).try_authorized(&addr)`:

- `Ok(true)` → eligible.
- `Ok(false)` → not eligible.
- `Err(_)` → the token is not a SAC (no admin/`authorized`), so the desk treats it as unrestricted. This is
  **documented fail-open for non-SAC tokens**; the admin must only register tokens whose restrictions they understand.
- For the mock contract token, `authorized()` is implemented to mirror SAC semantics and is used in unit tests.

### 8.2 Hold release

`release_hold(trade_id, index)`:

1. No hold at `index` → `NoHold`.
2. `authorized(beneficiary)` true → transfer `amount` to beneficiary, remove that hold, emit `hold_released`.
3. Else `now ≥ since + timeout_secs` → transfer to `fallback`, remove that hold, emit `hold_released` with
   `fallback_used = true`.
4. Else `HoldNotReady`.

`release_hold` is permissionless and never requires admin. A held amount is **not** counted as available escrow.

### 8.3 What the desk never does

- Never calls `clawback`, `set_authorized`, `set_admin` or `mint` on any token. It only reads authorization and
  transfers. The issuer keeps a monopoly on compliance actions, which is exactly the story.
- Never holds user secrets. Never has an admin withdrawal path.

---

## 9. Errors (normative)

| Code | Name | Human copy (UI) |
| --- | --- | --- |
| 1 | `AlreadyInitialized` | "Desk already initialised." (reserved: the constructor makes re-init impossible) |
| 2 | `NotInitialized` | "Desk is not initialised." |
| 3 | `Unauthorized` | "This wallet is not allowed to perform that action." |
| 4 | `NotFound` | "Not found on-chain." |
| 5 | `InvalidAmount` | "Amount must be greater than zero and within limits." |
| 6 | `InvalidParam` | "Invalid parameter." |
| 7 | `CollateralNotEligible` | "This collateral is not enabled on the desk." |
| 8 | `CashNotEligible` | "This cash asset is not enabled on the desk." |
| 9 | `HaircutTooHigh` | "Haircut exceeds the maximum for this collateral." |
| 10 | `OfferNotFound` | "Offer no longer exists." |
| 11 | `OfferClosed` | "Offer was cancelled or fully filled." |
| 12 | `OfferExpired` | "Offer expired. Refresh the book." |
| 13 | `InsufficientEscrow` | "Offer has less cash remaining than requested." |
| 14 | `MinFillNotMet` | "Amount is below the offer's minimum fill." |
| 15 | `StalePrice` | "NAV is stale. Publishing a fresh NAV is required." |
| 16 | `NoPrice` | "No NAV published for this collateral." |
| 17 | `PriceNotPositive` | "NAV must be positive." |
| 18 | `CounterpartyNotAuthorized` | "The issuer has not authorised a counterparty (or the desk) for this collateral." |
| 19 | `TradeNotOpen` | "This trade is no longer open." |
| 20 | `NotMature` | "The trade has not matured yet." |
| 21 | `GraceNotElapsed` | "The grace period after maturity has not elapsed." |
| 22 | `MarginHealthy` | "Collateral ratio is healthy; no margin call needed." |
| 23 | `MarginCallActive` | "A margin call is already active." |
| 24 | `MarginDeadlineNotPassed` | "The margin-call deadline has not passed." |
| 25 | `MarginUnhealthy` | "Collateral ratio is below the maintenance threshold. Top up first." |
| 26 | `HoldNotReady` | "The recipient is not authorised yet and the hold timeout has not elapsed." |
| 27 | `NoHold` | "There is no held delivery on this trade." |
| 28 | `MathOverflow` | "Amount too large." |
| 29 | `Paused` | "The desk is paused for new risk." |
| 30 | `SameToken` | "Cash and collateral cannot be the same asset." |
| 31 | `FeeTooHigh` | "Fee exceeds the maximum." |
| 32 | `TermOutOfBounds` | "Term is outside the allowed range." |
| 33 | `ExpiryInPast` | "Expiry must be in the future." |
| 34 | `Overflow` | "Arithmetic overflow." |

Rules: errors are a `#[contracterror] enum` with explicit discriminants; never panic with a string; new codes append
only; the UI maps unknown codes to "Transaction failed (code N)" and shows the error XDR on demand.

---

## 10. Events (normative)

All desk events are published as:

```rust
env.events().publish(
    (symbol_short!("apstar"), Symbol::new(&env, "trade_opened")),  // topics
    TradeOpened { ... },                                           // #[contracttype] data
);
```

The indexer decodes with the contract spec; the `(namespace, name)` topic pair lets one filter catch all desk events
while keeping names stable. Oracle events use the `oracle` namespace.

| Event | When | Data fields |
| --- | --- | --- |
| `initialized` | constructor | `admin, fee_bps, fee_recipient, max_nav_age_secs` |
| `cash_set` | `set_cash_token` | `token, decimals, enabled` |
| `collateral_set` | `set_collateral` | `token, oracle, asset, maintenance_bps, max_haircut_bps, enabled` |
| `offer_posted` | `post_offer` | `offer_id, maker, cash_token, collateral_token, principal_max, min_fill, rate_bps, haircut_bps, term_secs, expiry_ts` |
| `offer_cancelled` | `cancel_offer` | `offer_id, maker, refund` |
| `trade_opened` | `open` | `trade_id, offer_id, lender, borrower, principal, collateral_amount, nav, rate_bps, haircut_bps, maturity_ts` |
| `margin_called` | `margin_call` | `trade_id, nav, ratio_bps, deadline_ts` |
| `collateral_topped` | `top_up` | `trade_id, amount, collateral_amount, ratio_bps` |
| `trade_closed` | `close` | `trade_id, principal, interest, fee, nav, holds: u32` |
| `trade_rolled` | `roll` | `trade_id, old_rate_bps, new_rate_bps, interest_paid, fee_paid, maturity_ts` |
| `trade_defaulted` | `claim_default` | `trade_id, nav, debt, lender_collateral, borrower_excess, shortfall, holds: u32` |
| `hold_released` | `release_hold` | `trade_id, index, beneficiary, amount, fallback_used` |
| `fee_set` | `set_fee` | `fee_bps, fee_recipient` |
| `params_set` | `set_params` | `max_nav_age_secs, grace_secs, margin_deadline_secs, hold_timeout_secs, min_accrual_secs` |
| `paused` | `set_paused` | `paused` |
| `upgraded` | `upgrade` | `new_wasm_hash, ledger` |
| `price_set` | oracle | `asset, price, timestamp, source` |
| `admin_changed` | oracle (`set_admin`) | `new_admin` |

Event payloads use only `#[contracttype]` structs (no tuples) so the generated bindings and TS decoder are typed.

---

## 11. Invariants

Tests (doc 09) must assert each of these. Any violation is a release blocker.

| ID | Invariant | How tested |
| --- | --- | --- |
| I1 | For each cash token, `balance(desk) ≥ Σ offer.principal_remaining` (+ held cash, which is always 0) | After post/fill/cancel fuzz |
| I2 | A trade's `principal` is immutable except that it never changes (rolls do not capitalise) | Roll test |
| I3 | `collateral_amount` only increases (top-up) or is fully delivered on terminal transition | State-machine test |
| I4 | Terminal status is absorbing: no function moves `Closed`/`Defaulted` back to `Open` | Attempt each function on each status |
| I5 | Interest is monotonic in time and 0 at `t = last_accrual_ts` when `min_accrual = 0` | Property test |
| I6 | For every trade, collateral is delivered to exactly one party (or held for one beneficiary) at terminal state | Sum-of-payouts test |
| I7 | Holds exist only on a terminal trade, and `holds.len() ≤ 2` | Hold tests |
| I8 | `fee ≤ interest`, `fee_bps ≤ MAX_FEE_BPS` | Constructor + close tests |
| I9 | No risk-increasing action succeeds with a stale or missing price | Stale NAV tests |
| I10 | Every state-changing function requires auth from the economically responsible party | `env.auths()` assertions |
| I11 | Admin cannot move escrow or collateral: no function transfers to admin in its capacity as admin | Function inventory + tests |
| I12 | Paused blocks `post_offer` and `open` only | Pause tests |
| I13 | A trade's storage TTL outlives `maturity + grace + hold_timeout` | TTL test via `env.ledger()` |
| I14 | Rounding never favours the borrower on collateral sizing or the lender's close-out share beyond 1 unit | Unit tests at boundary values |

---

## 12. Spec refinements against the research MVP

The research MVP (`stellar-hackathon-project-research/src/app/winner/page.tsx`) is the baseline. These deliberate
changes are frozen here so nobody "fixes" them back:

| Research spec | Apstar spec | Why |
| --- | --- | --- |
| `init(admin, ...)` | `__constructor(admin, ...)` | Prevents initialization front-running; fewer states (ADR-004) |
| `min_term_secs` lock before close | `min_accrual_secs` only; close is always allowed | One unambiguous early-close rule; protects the lender's minimum economics without trapping a borrower who wants to repay (ADR-011) |
| Roll capitalises interest into principal | Roll pays interest + fee in cash, principal unchanged | Cleaner accounting, visible cash flow in the demo, keeps collateral ratio meaningful (ADR-010) |
| Fee in bps of interest unspecified | `fee_bps` of interest, default 1,000, capped at 5,000 | Concrete, testable, and honest vs. bps of principal |
| `release_hold(caller, id)` returns to original owner after 30 days | `release_hold(trade_id, index)`; `fallback` stored per hold | Handles default (lender is beneficiary, borrower is fallback) correctly |
| "Lender receives collateral worth debt, excess returned" | Rounds lender **up** to whole units, caps at holdings, records shortfall | Deterministic payout, no dust disputes |
| Oracle decimals fixed at 14 | Read from the oracle and stored per collateral | Works with any SEP-40 feed, not just Reflector's decimals |

---

## 13. Edge cases (must be handled)

| Case | Required behaviour |
| --- | --- |
| Offer expires between UI load and submit | `OfferExpired`; UI refreshes the book and explains |
| Partial fill leaves dust < `min_fill` | Allowed to fill the remainder in full; `min_fill` does not block a final partial |
| `top_up` with 0 | `InvalidAmount` |
| `open` with principal = 0 | `InvalidAmount` |
| Same token for cash and collateral | `SameToken` at post and open |
| NAV timestamp in the future | `StalePrice` |
| NAV exactly at max age | Accepted (`≤`) |
| Close at exactly `maturity_ts` | Allowed; interest to that second |
| Close during `MarginCalled` after deadline but before claim | Allowed (borrower protection) |
| Top-up that doesn't restore ratio | Allowed; status remains `MarginCalled`, deadline unchanged; event records ratio |
| `claim_default` before grace ends | `GraceNotElapsed` |
| `claim_default` on a healthy trade after maturity | Allowed (maturity is contractual) |
| Two `margin_call`s | Second reverts `MarginCallActive` |
| Roll with unhealthy ratio | `MarginUnhealthy` until top-up |
| Roll with a new term outside bounds | `TermOutOfBounds` |
| Amounts near `MAX_AMOUNT` | `InvalidAmount` before any multiplication |
| Issuer deauthorizes the desk itself mid-trade | Delivery to desk fails? Transfers out of the desk do not require desk authorization, only recipient; close still works; if the recipient is unauthorized → hold |
| Issuer deauthorizes borrower at close | Collateral goes to a hold (beneficiary borrower, fallback borrower) |
| Issuer deauthorizes lender at default | Collateral held for lender, fallback borrower after timeout |
| Token decimals > 18 | Rejected at registration |
| Oracle `decimals()` > 30 | Rejected at registration |
| Paused mid-trade | `post_offer`/`open`/`roll` blocked; `close`, `claim_default`, `top_up`, `release_hold` still allowed |

---

## 14. Worked end-to-end scenario (used by tests and the demo)

| Step | Actor | Call | Key numbers |
| --- | --- | --- | --- |
| 1 | Issuer | `setOptions` flags + `set_authorized(desk, lender, borrower, true)` | 4 classic txs + 1 SAC auth each |
| 2 | Issuer | `apstar_oracle.set_price(TBILL, 1.0000e14, now)` | NAV age 0 |
| 3 | Lender | `post_offer(100,000 TUSDC, 525, 200, 7d, expiry +24h, min_fill 1,000)` | Escrow 100,000 TUSDC |
| 4 | Borrower | `open(offer 1, 100,000)` | 102,000 TBILL in, 100,000 TUSDC out, `trade 1` |
| 5 | Issuer | `set_price(0.97e14, now)` | NAV 0.97 |
| 6 | Lender | `margin_call(1)` | ratio 9,892 bps, deadline +1h |
| 7 | Borrower | `top_up(1, 2,138.8960482 TBILL)` | ratio 10,100 bps → healthy |
| 8 | Borrower | `close(1)` | pays 100,014.5833333 TUSDC; receives 104,138.8960482 TBILL |
| 9 | Lender | `post_offer(cash=TUSDC, collateral=TBILL, principal_max=50,000, min_fill=0, rate=600, haircut=300, term=60s, expiry=now+10m)` | Escrow 50,000 TUSDC |
| 10 | Borrower | `open(offer 2, 50,000)` at NAV 0.97 | `ceil(50,000 × 10,300 × 1e14 / (10,000 × 0.97 × 1e14))` = **53,092.7835052 TBILL** in, 50,000 TUSDC out |
| 11 | — | wait 130 s (60 s maturity + 60 s grace) | — |
| 12 | Lender | `claim_default(2)` | lender **51,554.9828179 TBILL**; borrower excess **1,537.8006873 TBILL** (or a hold if deauthorized) |

> Step 12 uses one minimum-accrual day at 6% (`interest = 83,333,333` = 8.3333333 TUSDC): debt `500,083.3333333` TUSDC,
> lender share `ceil(debt / 0.97)` = `515,549,828,179` units, excess `530,927,835,052 − 515,549,828,179 = 15,378,006,873`
> units. (An earlier version of this table reused the 5.25% close-out numbers by mistake.)
>
> Step 10's collateral uses the **current** NAV (0.97): the same 3% haircut now needs 53,092.7835052 TBILL instead of
> 51,500 at par. That is a nice teaching moment for the video — mention it.

---

## 15. Rounding rules summary (memorise)

| Amount | Direction | Who benefits |
| --- | --- | --- |
| Collateral required | **ceil** | Lender |
| Collateral value | **floor** | Lender (earlier calls) |
| Interest | **floor** | Borrower |
| Fee | **floor** | Borrower (and desk gets ≤ its rate) |
| Required value for margin | **ceil** | Lender |
| Top-up needed | **ceil** | Lender |
| Lender's default share | **ceil**, capped at holdings | Lender |
| Borrower's excess | remainder | Borrower |
| Ratio | **floor** (bps) | Banker's rounding avoided; display only |
