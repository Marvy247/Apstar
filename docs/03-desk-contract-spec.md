# 03 · `apstar_desk` contract specification

**Status:** ✅ frozen · **Owner:** contracts · **Depends on:** `02-repo-mechanics.md` (normative math/constants)

This is the complete specification for the core Soroban contract. An implementer should be able to write it without
asking a product question. Anything marked **MUST** is part of the demo and the judging claims.

```
crate:      contracts/apstar-desk
package:    apstar-desk
lib name:   apstar_desk
artifact:   target/wasm32v1-none/release/apstar_desk.wasm
CLI alias:  apstar_desk
```

---

## 1. Responsibilities

1. Custody escrowed lender cash and posted borrower collateral.
2. Maintain a book of funded lend offers with partial fills.
3. Execute **atomic delivery-versus-payment** on `open`.
4. Accrue and settle interest with a desk fee.
5. Enforce margins: `margin_call` → `top_up` → `claim_default`.
6. Support `roll` with dual authorization.
7. Close out defaults at NAV, returning excess.
8. Read and honour issuer authorization from the collateral token; defer delivery into a **compliance hold** when the
   recipient is unauthorised.
9. Publish typed events for the indexer.
10. Never hold an admin path to user funds.

**Out of scope:** pricing/matching, KYC, custody of keys, upgrades of token contracts, liquidation auctions, interest
compounding, multi-collateral baskets, fiat settlement.

---

## 2. Module layout

```
contracts/apstar-desk/
├── Cargo.toml
└── src/
    ├── lib.rs          # #[contract] struct, constructor, entrypoints (thin)
    ├── types.rs        # DeskParams, Config, Offer, Trade, Hold, Quote, events, DataKey
    ├── errors.rs       # #[contracterror] Error
    ├── math.rs         # mul_div_ceil/floor, interest, collateral, ratio, payout
    ├── storage.rs      # keys, get/set, TTL bumps, counters, escrow ledger
    ├── oracle.rs       # SEP-40 client wrapper + freshness check
    ├── compliance.rs   # try_authorized, hold creation/release
    ├── admin.rs        # registration, params, pause, upgrade
    ├── offer.rs        # post/cancel/views
    ├── trade.rs        # open/close/margin/top_up/roll/claim_default
    └── test.rs         # 30+ tests (see doc 09)
```

Rules: entrypoints in `lib.rs` only delegate; business logic lives in modules and is unit-testable. No `unwrap()` in
non-test code — map every failure to `Error`.

```toml
[package]
name = "apstar-desk"
version = "0.1.0"
edition = "2021"

[lib]
crate-type = ["cdylib", "rlib"]

[dependencies]
soroban-sdk = { workspace = true }

[dev-dependencies]
soroban-sdk = { workspace = true, features = ["testutils"] }
```

---

## 3. Storage

### 3.1 Keys

```rust
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub enum DataKey {
    Config,              // instance: Config
    Paused,              // instance: bool
    NextOfferId,         // instance: u64
    NextTradeId,         // instance: u64
    Cash(Address),       // persistent: CashConfig
    Collateral(Address), // persistent: CollateralConfig
    Escrowed(Address),   // persistent: i128 per cash token
    Offer(u64),          // persistent: Offer
    Trade(u64),          // persistent: Trade
}
```

- **Instance** storage: `Config`, `Paused`, counters. Small, read on almost every call; bump on every entrypoint.
- **Persistent** storage: everything that must survive independently or be read by id.
- **No `Vec` of ids on-chain.** Enumeration is by counter + `list_*_ids(from, limit)` (bounded 50) and by events.
- **No `Address` collisions**: `Cash(token)` and `Collateral(token)` are distinct keys, so a token could theoretically
  be registered as both — rejected by the `SameToken` check at post/open.

### 3.2 TTL policy

Ledgers are ~5 s. Use `env.storage().persistent().extend_ttl(&key, threshold, extend_to)`:

| Entry | `threshold` | `extend_to` | Rationale |
| --- | --- | --- | --- |
| Offer | `30 days` in ledgers | `max(now, expiry_ts) + 30 days` | Offer can sit in the book; archive after expiry |
| Trade | `30 days` | `maturity_ts + grace + hold_timeout + 30 days` | Must outlive the whole lifecycle incl. hold |
| Cash/Collateral registry | `60 days` | `180 days` | Long-lived config |
| Instance | `30 days` | `90 days` | Bumped by any call |

Helper:

```rust
const LEDGER_SECS: u64 = 5;
fn secs_to_ledgers(secs: u64) -> u32 { (secs / LEDGER_SECS).min(u32::MAX as u64) as u32 }
fn bump_persistent(env: &Env, key: &DataKey, until_ts: u64) { /* extend_ttl with now + 30d threshold */ }
```

**MUST** have a test that advances the ledger past maturity and asserts the trade entry is still live (I13).

### 3.3 Escrow accounting

`Escrowed(cash_token)` is an `i128` running total of cash owed to open offers:

- `post_offer`: `escrowed += principal_max`
- `open`: `escrowed -= principal`
- `cancel_offer`: `escrowed -= principal_remaining`

It never includes active trades' principal (that cash already left the desk). Invariant I1: `balance(desk) ≥ escrowed`
for each cash token; because the desk has no other cash inflows except during a close/roll in the same transaction, the
two are normally equal. `reconcile(cash_token)` exposes both for the verify page.

---

## 4. Types

```rust
use soroban_sdk::{Address, contracttype, Symbol};

#[contracttype]
#[derive(Clone, Debug)]
pub struct DeskParams {
    pub max_nav_age_secs: u64,     // 129_600 default
    pub grace_secs: u64,           // 3_600 default; demo may use 60
    pub margin_deadline_secs: u64, // 3_600 default
    pub hold_timeout_secs: u64,    // 2_592_000 default
    pub min_accrual_secs: u64,     // 86_400 default
    pub min_principal: i128,       // 100_000_000 default (10 TUSDC)
}

#[contracttype]
#[derive(Clone, Debug)]
pub struct Config {
    pub admin: Address,
    pub fee_bps: u32,
    pub fee_recipient: Address,
    pub params: DeskParams,
}

#[contracttype]
#[derive(Clone, Debug, PartialEq)]
pub enum OfferStatus { Open = 0, Cancelled = 1, Filled = 2 }

#[contracttype]
#[derive(Clone, Debug)]
pub struct Offer {
    pub id: u64,
    pub maker: Address,
    pub cash_token: Address,
    pub collateral_token: Address,
    pub principal_max: i128,
    pub principal_remaining: i128,
    pub min_fill: i128,
    pub rate_bps: u32,
    pub haircut_bps: u32,
    pub term_secs: u64,
    pub expiry_ts: u64,
    pub posted_ts: u64,
    pub status: OfferStatus,
}

#[contracttype]
#[derive(Clone, Debug, PartialEq)]
pub enum TradeStatus {
    Open = 0,
    MarginCalled = 1,
    Closed = 2,
    Defaulted = 3,
}

#[contracttype]
#[derive(Clone, Debug)]
pub struct Hold {
    pub beneficiary: Address,
    pub fallback: Address,
    pub amount: i128,
    pub since: u64,
    pub timeout_secs: u64,
}

#[contracttype]
#[derive(Clone, Debug)]
pub struct Trade {
    pub id: u64,
    pub offer_id: u64,
    pub lender: Address,
    pub borrower: Address,
    pub cash_token: Address,
    pub collateral_token: Address,
    pub principal: i128,
    pub collateral_amount: i128,
    pub rate_bps: u32,
    pub haircut_bps: u32,
    pub nav_open: i128,
    pub nav_decimals: u32,
    pub cash_decimals: u32,
    pub collateral_decimals: u32,
    pub maintenance_bps: u32,
    pub open_ts: u64,
    pub last_accrual_ts: u64,
    pub maturity_ts: u64,
    pub status: TradeStatus,
    pub margin_deadline_ts: u64,
    pub interest_paid: i128,
    pub fee_paid: i128,
    pub holds: Vec<Hold>,
    pub closed_ts: u64,
}

#[contracttype]
#[derive(Clone, Debug)]
pub struct CashConfig { pub token: Address, pub decimals: u32, pub enabled: bool }

#[contracttype]
#[derive(Clone, Debug)]
pub struct CollateralConfig {
    pub token: Address,
    pub oracle: Address,
    pub asset: Asset,             // SEP-40 Asset enum, mirrored
    pub decimals: u32,
    pub nav_decimals: u32,
    pub maintenance_bps: u32,
    pub max_haircut_bps: u32,
    pub max_nav_age_secs: u64,    // 0 = use global
    pub enabled: bool,
}

// SEP-40 mirror so the desk does not depend on the oracle crate
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub enum Asset { Stellar(Address), Other(Symbol) }

#[contracttype]
#[derive(Clone, Debug)]
pub struct PriceData { pub price: i128, pub timestamp: u64 }

#[contracttype]
#[derive(Clone, Debug)]
pub struct Quote {
    pub trade_id: u64,
    pub status: TradeStatus,
    pub principal: i128,
    pub accrued_interest: i128,
    pub fee: i128,
    pub debt: i128,
    pub collateral_amount: i128,
    pub nav: i128,
    pub nav_ts: u64,
    pub nav_age_secs: u64,
    pub nav_stale: bool,
    pub nav_decimals: u32,
    pub collateral_value: i128,
    pub ratio_bps: u32,
    pub required_value: i128,
    pub top_up_needed: i128,
    pub maturity_ts: u64,
    pub seconds_to_maturity: u64,
    pub margin_deadline_ts: u64,
    pub can_close: bool,
    pub can_margin_call: bool,
    pub can_top_up: bool,
    pub can_claim_default: bool,
    pub can_roll: bool,
    pub holds: Vec<Hold>,
}

#[contracttype]
#[derive(Clone, Debug)]
pub struct Stats {
    pub offers_total: u64,
    pub offers_open: u64,
    pub trades_total: u64,
    pub trades_open: u64,
    pub principal_open: i128,
    pub collateral_open: i128,
    pub escrowed_total: i128,
    pub fee_bps: u32,
    pub paused: bool,
}

#[contracttype]
#[derive(Clone, Debug)]
pub struct Ids { pub next_offer_id: u64, pub next_trade_id: u64 }

#[contracttype]
#[derive(Clone, Debug)]
pub struct Reconcile { pub balance: i128, pub escrowed: i128 }
```

`Quote` is deliberately generous: it is the *only* place the UI gets derived numbers from (no client-side re-derivation
except display formatting). `quote()` returns `Option<Quote>`.

---

## 5. Interface (public ABI)

| # | Function | Auth | Mutates | Returns |
| --- | --- | --- | --- | --- |
| 1 | `__constructor(admin, fee_bps, fee_recipient, params)` | deployment | yes | — |
| 2 | `version() -> u32` | — | no | `1` |
| 3 | `get_config() -> Config` | — | no | config |
| 4 | `is_paused() -> bool` | — | no | paused |
| 5 | `set_cash_token(admin, token, enabled)` | admin | yes | — |
| 6 | `set_collateral(admin, token, oracle, asset, maintenance_bps, max_haircut_bps, max_nav_age_secs, enabled)` | admin | yes | — |
| 7 | `set_fee(admin, fee_bps, fee_recipient)` | admin | yes | — |
| 8 | `set_params(admin, params)` | admin | yes | — |
| 9 | `set_paused(admin, paused)` | admin | yes | — |
| 10 | `upgrade(admin, new_wasm_hash: BytesN<32>)` | admin | yes | — |
| 11 | `post_offer(maker, cash_token, collateral_token, principal_max, min_fill, rate_bps, haircut_bps, term_secs, expiry_ts) -> u64` | maker | yes | offer id |
| 12 | `cancel_offer(maker, offer_id)` | maker | yes | — |
| 13 | `open(borrower, offer_id, principal) -> u64` | borrower | yes | trade id |
| 14 | `close(borrower, trade_id)` | borrower | yes | — |
| 15 | `margin_call(lender, trade_id)` | lender | yes | — |
| 16 | `top_up(borrower, trade_id, amount)` | borrower | yes | — |
| 17 | `roll(borrower, lender, trade_id, new_rate_bps, new_term_secs)` | **both** | yes | — |
| 18 | `claim_default(lender, trade_id)` | lender | yes | — |
| 19 | `release_hold(trade_id, index)` | **none** | yes | — |
| 20 | `quote(trade_id) -> Option<Quote>` | — | no | quote |
| 21 | `get_offer(offer_id) -> Option<Offer>` | — | no | offer |
| 22 | `get_trade(trade_id) -> Option<Trade>` | — | no | trade |
| 23 | `get_cash_config(token) -> Option<CashConfig>` | — | no | config |
| 24 | `get_collateral_config(token) -> Option<CollateralConfig>` | — | no | config |
| 25 | `list_offer_ids(from_id, limit) -> Vec<u64>` | — | no | ids (≤ 50) |
| 26 | `list_trade_ids(from_id, limit) -> Vec<u64>` | — | no | ids (≤ 50) |
| 27 | `stats() -> Stats` | — | no | counters + escrow totals |
| 28 | `reconcile(cash_token) -> Reconcile` | — | no | balance vs escrowed |
| 29 | `next_ids() -> Ids` | — | no | next offer/trade ids |

`Stats`: `offers_total`, `offers_open`, `trades_total`, `trades_open`, `principal_open`, `collateral_open`,
`escrowed_total` (sum over registered cash tokens), `fee_bps`, `paused` — all fields are present in the struct.

Auth notes:

- Every mutating entrypoint calls `address.require_auth()` **first**, before reading state where possible, so error
  ordering is predictable.
- `roll` requires `borrower.require_auth()` and `lender.require_auth()`.
- `release_hold` requires no auth but still checks eligibility.
- Admin functions require `config.admin.require_auth()`.

---

## 6. Constructor and admin

### 6.1 Constructor

```rust
pub fn __constructor(env: Env, admin: Address, fee_bps: u32, fee_recipient: Address, params: DeskParams)
```

Validations:

- `fee_bps ≤ MAX_FEE_BPS` → else `FeeTooHigh`.
- `params.max_nav_age_secs` in `[60, MAX_ORACLE_AGE_CEIL]` → else `InvalidParam`.
- `params.grace_secs ≤ 30 days`, `margin_deadline_secs` in `[60, 30 days]`, `hold_timeout_secs` in `[3600, 365 days]`,
  `min_accrual_secs ≤ 30 days`.
- `params.min_principal > 0` → else `InvalidParam`.

Effects: write `Config`, `Paused=false`, counters `0`. Emit `initialized`.

No `require_auth` in the constructor: deployment is the authorization. This is safe because the instance is unusable
until an admin registers tokens, and it cannot be re-initialised.

### 6.2 `set_cash_token(admin, token, enabled)`

- Requires admin auth.
- Reads `token::TokenClient::new(&env, &token).decimals()`; rejects `> 18`.
- Upserts `CashConfig`. Emits `cash_set`.
- Disabling blocks **new** offers/opens only; existing escrow can still be cancelled.

### 6.3 `set_collateral(admin, token, oracle, asset, maintenance_bps, max_haircut_bps, max_nav_age_secs, enabled)`

- Requires admin auth.
- `1 ≤ maintenance_bps ≤ max_haircut_bps ≤ MAX_HAIRCUT_BPS`.
- `max_nav_age_secs == 0` or in `[60, MAX_ORACLE_AGE_CEIL]`.
- Reads `token::TokenClient::decimals()` (≤ 18) and `Sep40Client::new(&env, &oracle).decimals()` (≤ 30).
- Stores `CollateralConfig`; emits `collateral_set`.
- Changing the oracle mid-trade only affects future margin checks and close-outs. That is intentional; the event records
  the change and the UI shows the oracle address per collateral.

### 6.4 `set_fee`, `set_params`, `set_paused`

- Admin auth, bounds as in `02 §6`; emit `fee_set` / `params_set` with the new values.
- `set_fee` cannot change fees on existing trades (fee is applied at settlement using the **current** config; document
  that in the UI: "desk fee 10% of interest").
- `set_params` MUST NOT retroactively break an existing trade; if `hold_timeout_secs` shrinks, existing holds keep their
  stored `timeout_secs`.

### 6.5 `upgrade(admin, new_wasm_hash)`

- Admin auth; `env.deployer().update_current_contract_wasm(new_wasm_hash)`; emit `upgraded`.
- No `migrate` in v1 (storage layout unchanged). Document the upgrade key risk in doc 13.

---

## 7. Offer functions

### 7.1 `post_offer`

Parameters and validation:

| Param | Rule | Error |
| --- | --- | --- |
| `maker` | auth | `Unauthorized` |
| `cash_token` | registered + enabled | `CashNotEligible` |
| `collateral_token` | registered + enabled | `CollateralNotEligible` |
| cash vs collateral | must differ | `SameToken` |
| `principal_max` | `min_principal ≤ x ≤ MAX_AMOUNT` | `InvalidAmount` |
| `min_fill` | `0 ≤ min_fill ≤ principal_max` | `InvalidParam` |
| `rate_bps` | `≤ MAX_RATE_BPS` | `InvalidParam` |
| `haircut_bps` | `≤ collateral.max_haircut_bps` | `HaircutTooHigh` |
| `term_secs` | `[MIN_TERM_SECS, MAX_TERM_SECS]` | `TermOutOfBounds` |
| `expiry_ts` | `> now` | `ExpiryInPast` |
| paused | false | `Paused` |

Effects (CEI):

1. Increment `NextOfferId`; build `Offer { status: Open, principal_remaining: principal_max, posted_ts: now, .. }`.
2. Write offer, bump TTL.
3. `escrowed += principal_max`; write.
4. Interaction: `TokenClient::new(cash).transfer(&maker, &desk, &principal_max)` (source-account auth covers the maker).
5. Emit `offer_posted`, return id.

Order note: state is written before the transfer; if the transfer fails the whole transaction reverts, so there is no
inconsistent state. Keeping the transfer last makes the auth tree and simulation output easier to read.

### 7.2 `cancel_offer(maker, offer_id)`

- Load offer; `maker.require_auth()`; `offer.maker == maker` else `Unauthorized`.
- `status == Open` else `OfferClosed`.
- Refund `principal_remaining` to maker; set `status = Cancelled`, `principal_remaining = 0`; decrement escrow.
- Works for expired offers too.
- Emit `offer_cancelled`.

---

## 8. Trade functions

### 8.1 `open(borrower, offer_id, principal)`

The core function. **MUST** be atomic. Full algorithm:

```
1  require_not_paused()
2  borrower.require_auth()
3  now = env.ledger().timestamp()
4  offer = load_offer(offer_id)?                       // OfferNotFound
5  require offer.status == Open                        // OfferClosed
6  require now < offer.expiry_ts                       // OfferExpired
7  require principal > 0 && principal <= MAX_AMOUNT    // InvalidAmount
8  require principal >= offer.min_fill                 // MinFillNotMet
9  require principal <= offer.principal_remaining      // InsufficientEscrow
10 cash = load_cash(offer.cash_token)?                 // CashNotEligible
11 require cash.enabled
12 coll = load_collateral(offer.collateral_token)?     // CollateralNotEligible
13 require coll.enabled
14 require cash.token != coll.token                     // SameToken
15 require offer.haircut_bps <= coll.max_haircut_bps   // HaircutTooHigh
16 price = read_fresh_price(coll, now)?                // NoPrice | StalePrice | PriceNotPositive
17 collateral_amount = math::collateral_required(principal, offer.haircut_bps, price, ...)?
18 require collateral_amount > 0                         // InvalidAmount
19 require_authorized(coll.token, borrower)?            // CounterpartyNotAuthorized
20 require_authorized(coll.token, offer.maker)?         // CounterpartyNotAuthorized
21 require_authorized(coll.token, desk_address)?        // CounterpartyNotAuthorized
22 trade_id = next_trade_id()
23 offer.principal_remaining -= principal
24 if offer.principal_remaining == 0 { offer.status = Filled }
25 trade = Trade { id: trade_id, offer_id, lender: offer.maker, borrower: borrower.clone(),
                   principal, collateral_amount, rate_bps: offer.rate_bps, haircut_bps: offer.haircut_bps,
                   nav_open: price.price, nav_decimals: coll.nav_decimals, cash_decimals: cash.decimals,
                   collateral_decimals: coll.decimals, maintenance_bps: coll.maintenance_bps,
                   open_ts: now, last_accrual_ts: now, maturity_ts: now + offer.term_secs,
                   status: Open, margin_deadline_ts: 0, interest_paid: 0, fee_paid: 0,
                   hold: None, closed_ts: 0 }
26 write offer, trade; escrowed -= principal; bump TTLs
27 TokenClient(collateral).transfer(&borrower, &desk, &collateral_amount)
28 TokenClient(cash).transfer(&desk, &borrower, &principal)
29 emit trade_opened(trade_id, ...)
30 return trade_id
```

Notes:

- Steps 19–21 use `try_authorized`; see `02 §8.1`. The desk's own authorization is required because it will hold the
  token. **If the issuer has `AUTH_REQUIRED` and the desk is not authorized, the transfer at step 27 would fail anyway**;
  the explicit check turns an opaque token error (`#11`) into a clear desk error.
- The collateral transfer happens **before** the cash transfer. If the cash transfer fails, the whole invocation reverts,
  including the collateral transfer — atomicity is guaranteed by the host.
- `nav_open` is stored for audit and for UI comparison ("NAV at open" vs "now"). It is never used for margin math.
- Partial fills keep the offer open; `min_fill` is checked per fill but the final remainder may be smaller than
  `min_fill` (a fill equal to the remainder is always allowed).
- `expiry_ts == now` is expired (`now < expiry_ts` required).

### 8.2 `close(borrower, trade_id)`

```
1  borrower.require_auth()
2  trade = load_trade(trade_id)?                        // NotFound
3  require trade.borrower == borrower                   // Unauthorized
4  require status ∈ {Open, MarginCalled}                // TradeNotOpen
5  now = ledger.timestamp()
6  (interest, fee) = math::accrual(trade, now)?         // uses last_accrual_ts, min accrual
7  debt = principal + interest
8  if authorized(trade.collateral_token, borrower) {
9      TokenClient(collateral).transfer(&desk, &borrower, &trade.collateral_amount)
10 } else {
11     trade.holds.push_back(Hold { beneficiary: borrower, fallback: borrower,
                                     amount: collateral_amount, since: now,
                                     timeout_secs: config.params.hold_timeout_secs })
12 }
13 TokenClient(cash).transfer(&borrower, &desk, &debt)
14 TokenClient(cash).transfer(&desk, &lender, &(principal + interest - fee))
15 if fee > 0 { TokenClient(cash).transfer(&desk, &fee_recipient, &fee) }
16 trade.status = Closed; closed_ts = now; interest_paid += interest; fee_paid += fee
17 write trade; emit trade_closed(holds = trade.holds.len())
```

Notes:

- Close is allowed **before** maturity (early repurchase) and **after** maturity, as long as the lender has not claimed
  default. It is always allowed while paused.
- Interest uses `min_accrual_secs`; a same-day close still pays one day.
- The borrower pays `debt` into the desk, then the desk pays the lender and the fee recipient. Three transfers are
  visible in one transaction; the demo highlights this.
- If `authorized()` is true but the transfer still fails (e.g. the issuer deauthorized the desk's counterparty between
  the check and the transfer — impossible within one invocation), the transaction reverts; no partial delivery.
- `interest` is computed once; the lender's and fee recipient's shares sum exactly to `interest`.

### 8.3 `margin_call(lender, trade_id)`

```
1  lender.require_auth()
2  trade = load_trade?; require trade.lender == lender     // Unauthorized
3  require trade.status == Open                            // TradeNotOpen | MarginCallActive
4  price = read_fresh_price(coll, now)?                    // fails closed
5  ratio/value = math::collateral_value(...)
6  required = ceil(debt * (10_000 + maintenance_bps) / 10_000)
7  require value < required                               // MarginHealthy
8  trade.status = MarginCalled
9  trade.margin_deadline_ts = now + config.params.margin_deadline_secs
10 emit margin_called(trade_id, price.price, ratio_bps, deadline)
```

`debt` here is principal + interest accrued to now (interest not yet paid). `margin_call` does **not** mutate
`last_accrual_ts` and does not charge interest; it only flags.

### 8.4 `top_up(borrower, trade_id, amount)`

```
1  borrower.require_auth()
2  trade = load_trade?; require trade.borrower == borrower
3  require trade.status == MarginCalled                    // TradeNotOpen
4  require amount > 0                                      // InvalidAmount
5  TokenClient(collateral).transfer(&borrower, &desk, &amount)
6  trade.collateral_amount += amount
7  price = lastprice (may be stale? NO — require fresh)   // StalePrice
8  if math::healthy(trade, price) { trade.status = Open; trade.margin_deadline_ts = 0 }
9  write; emit collateral_topped(trade_id, amount, collateral_amount, ratio_bps)
```

A partial top-up that does not restore the ratio keeps the trade `MarginCalled` with the **original** deadline. The event
shows the new ratio so the UI can say "still short by X".

### 8.5 `roll(borrower, lender, trade_id, new_rate_bps, new_term_secs)`

```
1  borrower.require_auth(); lender.require_auth()
2  trade = load_trade?; require trade.borrower == borrower && trade.lender == lender
3  require status ∈ {Open, MarginCalled}
4  require new_rate_bps <= MAX_RATE_BPS; term in bounds
5  now = ledger.timestamp()
6  (interest, fee) = accrual(trade, now)
7  price = read_fresh_price(coll, now)?
8  require healthy_with_debt_after_interest(trade, price)  // MarginUnhealthy
9  TokenClient(cash).transfer(&borrower, &desk, &(interest)) // borrower funds interest+fee
10 if interest > 0 {
11     TokenClient(cash).transfer(&desk, &lender, &(interest - fee))
12     if fee > 0 { TokenClient(cash).transfer(&desk, &fee_recipient, &fee) }
13 }
14 trade.rate_bps = new_rate_bps
15 trade.last_accrual_ts = now
16 trade.maturity_ts = now + new_term_secs
17 trade.status = Open; trade.margin_deadline_ts = 0
18 trade.interest_paid += interest; trade.fee_paid += fee
19 write; emit trade_rolled
```

`roll` settles interest in cash (ADR-010). It requires the borrower to have cash; if not, they must close instead. The
UI explains this and shows the exact interest due before prompting.

### 8.6 `claim_default(lender, trade_id)`

```
1  lender.require_auth()
2  trade = load_trade?; require trade.lender == lender
3  now = ledger.timestamp()
4  if status == Open:
5      require now >= maturity_ts + grace_secs          // NotMature | GraceNotElapsed
6  else if status == MarginCalled:
7      require now >= margin_deadline_ts                // MarginDeadlineNotPassed
8  else: revert TradeNotOpen
9  price = read_fresh_price(coll, now)?                 // fail closed (valuation needed)
10 (interest, _fee) = accrual(trade, now)               // fee not charged on default
11 debt = principal + interest
12 lender_units = min(collateral_amount, ceil(debt * 10^nav_dec / (price * 10^cash_dec)))
13 excess = collateral_amount - lender_units
14 shortfall = max(0, debt - value_of(lender_units, price))
15 deliver lender_units to lender (or hold: beneficiary lender, fallback borrower)
16 if excess > 0: deliver excess to borrower (or hold: beneficiary borrower, fallback borrower)
17 status = Defaulted; closed_ts = now; interest_paid += interest
18 write; emit trade_defaulted(..., holds = trade.holds.len())
```

Only one collateral token, so at most two deliveries and at most **one** hold (the implementation stores the hold for the
larger/primary delivery; if both are held, store the lender's hold first and record the borrower excess in the same
`Hold`? No — see below).

**Hold cardinality resolution (normative):** if both deliveries are blocked, the contract performs the lender's hold as
the trade's `hold`, and **reverts** the borrower-excess delivery only if that would lose funds — which it cannot,
because a revert would undo the whole close-out. Therefore the implementation MUST allow a **list of holds**:

```rust
pub holds: Vec<Hold>,   // 0..=2 entries, replaces `hold: Option<Hold>`
```

`Quote.holds: Vec<Hold>` and `release_hold(trade_id, index)`. This is the only place the earlier `Option<Hold>` design
is insufficient; it is frozen here. The UI shows each held leg separately. (API/DB model both as rows.)

If one delivery is held and the other is not, the trade is terminal with one hold row. `release_hold` handles them
independently.

### 8.7 `release_hold(trade_id, index)`

```
1  trade = load_trade?; hold = trade.holds.get(index)?    // NoHold
2  now = ledger.timestamp()
3  if authorized(collateral, hold.beneficiary) {
4      transfer(desk → beneficiary, hold.amount)
5      fallback_used = false
6  } else if now >= hold.since + hold.timeout_secs {
7      transfer(desk → hold.fallback, hold.amount)
8      fallback_used = true
9  } else { revert HoldNotReady }
10 remove hold from trade.holds; write; emit hold_released
```

Permissionless. The `fallback` is the original owner of the asset (borrower for collateral returns; borrower for excess).

---

## 9. View functions

### 9.1 `quote(trade_id)`

Returns `None` if the trade does not exist. Never reverts on a stale/missing price; instead it returns
`nav_stale = true` and `nav = 0` (or the last known price if readable) plus `can_* = false` for actions requiring a fresh
price. Computation:

- `accrued_interest = interest(principal, rate_bps, now - last_accrual_ts)` using the min accrual.
- `debt = principal + accrued_interest`.
- `nav`, `nav_ts`, `nav_age_secs`, `nav_stale` from `lastprice`.
- `collateral_value` (0 if no price), `ratio_bps`, `required_value`, `top_up_needed`.
- `can_close = status ∈ {Open, MarginCalled}`.
- `can_margin_call = status == Open && !nav_stale && ratio < required`.
- `can_top_up = status == MarginCalled`.
- `can_claim_default = (status == Open && now ≥ maturity + grace) || (status == MarginCalled && now ≥ deadline)`.
- `can_roll = status ∈ {Open, MarginCalled} && !nav_stale && healthy_after_interest`.
- `holds` echoed.

The UI calls `quote()` on every trade detail load and before every action. **No derived money value on a trade may be
computed in the browser** other than formatting. The one exception is the pre-action *estimate* in the post/open dialogs
(collateral required, interest at maturity), which uses the same integer formulas from `packages/shared` and is labelled
"estimate"; the contract remains authoritative and the UI must never send an amount derived from it.

### 9.2 Getters and lists

- `list_offer_ids(from_id, limit)`: `limit` clamped to 50; returns ids from `from_id` to `min(next_id-1, from_id+limit-1)`,
  including cancelled/filled ones (the indexer filters). Missing ids are skipped, not filled with 0.
- `list_trade_ids(from_id, limit)`: same.
- `stats()`: counters and sums; for `principal_open`/`collateral_open`, iterate at most the last 200 trades (bounded) to
  keep the view cheap, and document that the indexer holds the authoritative aggregate.
- `reconcile(cash_token)`: builds `Reconcile { balance: TokenClient::balance(desk), escrowed: Escrowed(cash_token) }`.

---

## 10. Internal helpers

```rust
// math.rs
pub fn mul_div_floor(a: i128, b: i128, c: i128) -> Result<i128, Error>;
pub fn mul_div_ceil(a: i128, b: i128, c: i128) -> Result<i128, Error>;
pub fn collateral_required(principal: i128, haircut_bps: u32, price: &PriceData,
                           nav_dec: u32, coll_dec: u32, cash_dec: u32) -> Result<i128, Error>;
pub fn collateral_value(units: i128, price: &PriceData,
                        nav_dec: u32, coll_dec: u32, cash_dec: u32) -> Result<i128, Error>;
pub fn accrual(principal: i128, rate_bps: u32, elapsed: u64) -> Result<(i128, i128), Error>; // (interest, fee)
pub fn ratio_bps(value: i128, debt: i128) -> Result<u32, Error>;
pub fn top_up_needed(debt: i128, maintenance_bps: u32, price: &PriceData, ...) -> Result<i128, Error>;
pub fn default_split(collateral: i128, debt: i128, price: &PriceData, ...) -> Result<(i128, i128), Error>;
```

```rust
// oracle.rs
pub fn last_price(env: &Env, cfg: &CollateralConfig, now: u64, global_max_age: u64)
    -> Result<PriceData, Error>;
pub fn fresh_price(env: &Env, cfg: &CollateralConfig, now: u64, global_max_age: u64)
    -> Result<PriceData, Error>;   // enforces age + positivity
```

```rust
// compliance.rs
pub fn is_authorized(env: &Env, token: &Address, who: &Address) -> bool; // fail-open on non-SAC
pub fn require_authorized(env: &Env, token: &Address, who: &Address) -> Result<(), Error>;
```

`is_authorized` MUST use `try_authorized` and MUST NOT panic. It is called for the desk address, both parties, and
delivery recipients.

```rust
// storage.rs
pub fn next_offer_id(env: &Env) -> u64;
pub fn next_trade_id(env: &Env) -> u64;
pub fn escrow_add(env: &Env, token: &Address, amount: i128) -> Result<(), Error>;
pub fn escrow_sub(env: &Env, token: &Address, amount: i128) -> Result<(), Error>;
pub fn bump_instance(env: &Env);
pub fn bump_offer(env: &Env, offer: &Offer);
pub fn bump_trade(env: &Env, trade: &Trade);
```

---

## 11. Reference skeleton

```rust
#![no_std]
use soroban_sdk::{contract, contractimpl, token, Address, BytesN, Env, Vec};

mod admin; mod compliance; mod errors; mod math; mod offer; mod oracle;
mod storage; mod trade; mod types;
#[cfg(test)] mod test;

pub use errors::Error;
pub use types::*;

#[contract]
pub struct ApstarDesk;

#[contractimpl]
impl ApstarDesk {
    pub fn __constructor(env: Env, admin: Address, fee_bps: u32, fee_recipient: Address, params: DeskParams) {
        admin::constructor(&env, admin, fee_bps, fee_recipient, params);
    }

    pub fn version(_env: Env) -> u32 { 1 }

    pub fn get_config(env: Env) -> Config { storage::config(&env) }
    pub fn is_paused(env: Env) -> bool { storage::is_paused(&env) }

    pub fn set_cash_token(env: Env, admin: Address, token: Address, enabled: bool) -> Result<(), Error> {
        admin::set_cash_token(&env, admin, token, enabled)
    }

    pub fn set_collateral(env: Env, admin: Address, token: Address, oracle: Address, asset: Asset,
                          maintenance_bps: u32, max_haircut_bps: u32, max_nav_age_secs: u64,
                          enabled: bool) -> Result<(), Error> {
        admin::set_collateral(&env, admin, token, oracle, asset, maintenance_bps,
                              max_haircut_bps, max_nav_age_secs, enabled)
    }

    pub fn post_offer(env: Env, maker: Address, cash_token: Address, collateral_token: Address,
                      principal_max: i128, min_fill: i128, rate_bps: u32, haircut_bps: u32,
                      term_secs: u64, expiry_ts: u64) -> Result<u64, Error> {
        offer::post(&env, maker, cash_token, collateral_token, principal_max, min_fill,
                    rate_bps, haircut_bps, term_secs, expiry_ts)
    }

    pub fn open(env: Env, borrower: Address, offer_id: u64, principal: i128) -> Result<u64, Error> {
        trade::open(&env, borrower, offer_id, principal)
    }

    pub fn close(env: Env, borrower: Address, trade_id: u64) -> Result<(), Error> {
        trade::close(&env, borrower, trade_id)
    }

    pub fn quote(env: Env, trade_id: u64) -> Option<Quote> { trade::quote(&env, trade_id) }

    // ... remaining entrypoints delegate the same way
}
```

**Error return convention:** use `Result<T, Error>` on every entrypoint. Soroban encodes this as a contract error with
the enum's discriminant, which the UI decodes. Never `panic!` for user-input failures; panics are reserved for
impossible states and are tested.

---

## 12. Resource, storage and rent notes

| Concern | Guidance |
| --- | --- |
| Entry size | Keep `Trade` under ~400 bytes. Do not store strings or vectors except `holds` (≤ 2) |
| Instance reads | `Config` is read by almost every function; instance storage is the cheapest |
| Persistent writes | One write per offer/trade mutation; batch field updates before a single `set` |
| TTL | Bump on **every** mutation, not only creation; a long trade must survive a quiet period |
| Cross-contract calls | 2–4 per `open`; cache `TokenClient` instances in locals, do not re-create per call |
| Events | 1 event per state change; do not emit inside loops (there are no loops over users) |
| View cost | `quote()` reads one trade + one price; safe for simulation on every page load |
| Worst case | `claim_default` with two holds: 2 transfers, 1 price read, ~1 write |

**Do not** add unbounded iteration (e.g. "list all trades of a party"). That is the indexer's job.

---

## 13. Authorization tree (what the frontend must sign)

Soroban authorizes through `require_auth` calls. The **transaction source account's signature covers its own
invocations** (source-account credentials), which keeps single-party flows to one wallet signature:

| Flow | Tx source | Also needs an auth entry? |
| --- | --- | --- |
| `post_offer` | lender | No — lender is source and the only authorizer |
| `open` | borrower | No — borrower authorizes the desk call and the collateral transfer from itself |
| `close` | borrower | No |
| `top_up` | borrower | No |
| `margin_call` | lender | No |
| `claim_default` | lender | No |
| `release_hold` | anyone | No |
| `roll` | borrower | **Yes** — lender must sign a Soroban auth entry (`signAuthEntry`) |
| `set_authorized` (issuer) | issuer | No |

Frontend implication: all P0 flows work with wallets that only sign transactions. `roll` requires a wallet with
auth-entry signing (Varial, formerly Freighter, supports it; several other wallets reject it — verify before the demo). The UI detects the error and offers
"ask the lender to sign" or a script fallback. This is documented in `07-frontend-spec.md §8`.

---

## 14. Contract-level acceptance tests (mirrors doc 09)

The contract is not done until these pass:

1. Constructor bounds (fee, params) and double-init impossibility.
2. Register cash/collateral; decimals read correctly; disabling blocks new risk.
3. Post offer escrows cash; escrow total matches token balance.
4. Open with NAV 1.0 produces exactly `ceil(P × 1.02)` collateral and transfers both legs in one invocation.
5. Open with a haircut above the registry maximum → `HaircutTooHigh`.
6. Open with a stale NAV → `StalePrice`; missing price → `NoPrice`; zero price → `PriceNotPositive`.
7. Open with a deauthorized borrower → `CounterpartyNotAuthorized` (using real `IssuerFlags`).
8. Partial fills decrement `principal_remaining`; final fill marks `Filled`; cancel refunds the remainder.
9. Interest matches the worked example at 1 day and 7 days, including the minimum accrual.
10. Close pays lender + fee recipient exactly; collateral returns; status `Closed`.
11. Close with deauthorized borrower creates a hold and does not revert.
12. Margin call only when unhealthy; not when healthy; not twice.
13. Top-up restores health and clears the call; partial top-up keeps it with the same deadline.
14. Roll requires both auths, pays interest, resets accrual, updates rate/maturity, rejects unhealthy.
15. Default before grace → `GraceNotElapsed`; after grace delivers lender collateral and borrower excess.
16. Default with a shortfall records it and caps the lender at holdings.
17. Release hold before authorization → `HoldNotReady`; after authorization → delivered; after timeout → fallback.
18. Paused blocks post/open, allows close/claim/release.
19. Every state change asserts the expected `env.auths()`.
20. A fuzz/property sequence preserves I1 (escrow coverage) and I6 (collateral conservation).
