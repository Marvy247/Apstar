# 04 · `apstar_oracle` contract specification (SEP-40)

**Status:** ✅ frozen · **Owner:** contracts · **Depends on:** `02-repo-mechanics.md §7`

A small SEP-40 compliant price feed used to publish the demo NAV for `TBILL`. Its purpose is to make the desk
**feed-agnostic**: the desk consumes only the SEP-40 consumer interface, so the same code works with this oracle,
Reflector, or RedStone by changing one registered address.

```
crate:      contracts/apstar-oracle
package:    apstar-oracle
lib:        apstar_oracle
artifact:   target/wasm32v1-none/release/apstar_oracle.wasm
CLI alias:  apstar_oracle
```

---

## 1. Scope

**Does:** store admin-published prices per asset with timestamps; answer the SEP-40 consumer interface; keep a bounded,
prunable history; enforce basic sanity (positive price, no future timestamps, optional max move per update).

**Does not:** compute prices, aggregate venues, run TWAPs, sign anything, or read other oracles. It is a publisher, not
an aggregator.

**Label:** in the demo UI and README this is the **"demo NAV feed (testnet)"**. The transparency page shows real RedStone
mainnet feeds separately. Never imply the demo feed is a market price.

---

## 2. SEP-40 interface (exact)

The contract MUST expose these functions with these signatures and semantics (SEP-0040, Version 0.1.0):

```rust
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct PriceData {
    pub price: i128,      // price * 10^decimals
    pub timestamp: u64,   // Unix seconds, bucketed by resolution
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub enum Asset {
    Stellar(Address),     // SAC address of a Stellar asset
    Other(Symbol),        // e.g. Symbol("TBILL") for a labelled non-SAC asset
}

pub trait PriceFeedTrait {
    fn base(env: Env) -> Asset;
    fn assets(env: Env) -> Vec<Asset>;
    fn decimals(env: Env) -> u32;
    fn resolution(env: Env) -> u32;
    fn price(env: Env, asset: Asset, timestamp: u64) -> Option<PriceData>;
    fn prices(env: Env, asset: Asset, records: u32) -> Option<Vec<PriceData>>;
    fn lastprice(env: Env, asset: Asset) -> Option<PriceData>;
}
```

Soroban does not enforce trait implementations across contracts; what matters is the **ABI**. Write the functions
directly on the contract impl (and optionally define the trait for documentation). Generated TypeScript bindings must
show the same names and argument order.

Semantics we implement:

| Function | Behaviour |
| --- | --- |
| `base()` | `Asset::Other(Symbol::new(&env, "USD"))` — the demo feed quotes everything in USD |
| `assets()` | Registered assets, in registration order, max 20 |
| `decimals()` | Fixed at construction, default **14**; immutable |
| `resolution()` | Fixed at construction, default **300** s (5 minutes); immutable |
| `lastprice(asset)` | Latest `PriceData` for a registered asset, `None` for unknown |
| `price(asset, ts)` | Record whose normalized timestamp equals `floor(ts / resolution) * resolution`; `None` if absent |
| `prices(asset, n)` | Up to `n` newest-first records, `n` clamped to `[1, 100]`; `None` for unknown asset; `Some(vec![])` if no data |

Consumer expectations (from SEP-40) we honour:

- Unknown assets and out-of-range timestamps return `None`, never an error.
- `PriceData.timestamp` is bucketed by resolution: `floor(now / resolution) * resolution`.
- `decimals`/`resolution` never change after deployment.
- The contract address is stable across upgrades.

---

## 3. Storage

```rust
#[contracttype]
pub enum DataKey {
    Config,                  // instance: OracleConfig
    Assets,                  // instance: Vec<Asset>
    Series(Asset),           // persistent: SeriesMeta
    Point(Asset, u64),       // persistent: PriceData (keyed by normalized ts)
}

#[contracttype]
pub struct OracleConfig {
    pub admin: Address,
    pub decimals: u32,          // immutable
    pub resolution: u32,        // immutable
    pub max_move_bps: u32,      // 0 = disabled
    pub max_history: u32,       // number of points retained per asset (default 288)
    pub max_future_skew_secs: u64, // default 60
}

#[contracttype]
pub struct SeriesMeta {
    pub latest_ts: u64,
    pub latest_price: i128,
    pub count: u32,
}
```

Design note: do **not** store the whole history in one `Vec`. Soroban entry-size limits and read costs make a single
50 KB value a liability. One ledger entry per point is cheap to write, cheap to read for `lastprice`, and easy to prune.

### 3.1 TTL

| Entry | Bump |
| --- | --- |
| `Config`, `Assets` | instance: threshold 30 days, extend 180 days |
| `Series(asset)` | threshold 30 days, extend 365 days |
| `Point(asset, ts)` | threshold 30 days, extend 365 days |

Points older than `max_history × resolution` are **deleted** on the next `set_price`, which refunds rent.

---

## 4. Entrypoints

| Function | Auth | Notes |
| --- | --- | --- |
| `__constructor(admin, decimals, resolution, max_move_bps, max_history)` | deployment | Validates `decimals ≤ 18`, `resolution ∈ [1, 86400]`, `max_history ∈ [8, 2880]` |
| `register_asset(admin, asset)` | admin | Max 20 assets; duplicate → `AssetAlreadyRegistered` |
| `set_price(admin, asset, price, timestamp)` | admin | Normalises ts, validates, writes point + series, prunes, emits |
| `set_max_move_bps(admin, bps)` | admin | ≤ 10,000; 0 disables |
| `set_admin(admin, new_admin)` | admin | Emits `admin_changed` |
| `upgrade(admin, new_wasm_hash)` | admin | — |
| `get_config() -> OracleConfig` | — | View |
| `series(asset) -> Option<SeriesMeta>` | — | View, convenience |
| `base/assets/decimals/resolution/price/prices/lastprice` | — | SEP-40 |

### 4.1 `set_price` algorithm

```
1  admin.require_auth()
2  cfg = config(); require asset ∈ Assets                      // AssetNotRegistered
3  require price > 0                                            // PriceNotPositive
4  now = ledger.timestamp()
5  require timestamp <= now + max_future_skew_secs              // FutureTimestamp
6  ts = (timestamp / resolution) * resolution
7  if cfg.max_move_bps > 0 && series.count > 0:
8      delta_bps = abs(price - latest_price) * 10_000 / latest_price
9      require delta_bps <= max_move_bps                       // PriceMoveTooLarge
10 write Point(asset, ts) = PriceData { price, timestamp: ts }
11 update SeriesMeta { latest_ts: max(ts, old.latest_ts), latest_price: price at latest_ts, count += (new ? 1 : 0) }
12 prune: if count > max_history, delete Point(asset, latest_ts - max_history * resolution)
13 bump TTLs; emit price_set(asset, price, ts, source)
```

Subtleties:

- A price updated twice within the same bucket overwrites the point; `count` is not incremented again.
- Publishing a timestamp **older** than `latest_ts` is allowed (for backfills/repairs) but does **not** change
  `latest_price` unless it is newer. `lastprice` always returns the newest point.
- The optional move guard is disabled in the demo (so a NAV shock can be demonstrated) and enabled in production
  guidance (e.g. 1,000 bps).
- `source` is a `Symbol` supplied by the publisher ("manual", "issuer", "cron") and stored in the event only.

### 4.2 View semantics

- `lastprice(asset)` reads `SeriesMeta.latest_ts` then `Point(asset, latest_ts)`. Two reads, no iteration.
- `prices(asset, n)` walks backwards `n` steps of `resolution`, skipping gaps, newest first.
- `price(asset, ts)` normalizes and reads one point.

All views return `None` for unregistered assets (SEP-40 requires `None`, not a panic).

---

## 5. Errors

| Code | Name | When |
| --- | --- | --- |
| 1 | `AlreadyInitialized` | unreachable with constructor; defensive |
| 2 | `NotInitialized` | defensive |
| 3 | `Unauthorized` | non-admin |
| 4 | `AssetNotRegistered` | `set_price`/`price` on unknown asset (view returns `None` instead) |
| 5 | `AssetAlreadyRegistered` | duplicate registration |
| 6 | `TooManyAssets` | > 20 |
| 7 | `PriceNotPositive` | `price ≤ 0` |
| 8 | `FutureTimestamp` | `ts > now + skew` |
| 9 | `PriceMoveTooLarge` | move guard |
| 10 | `InvalidParam` | constructor/admin bounds |
| 11 | `MathOverflow` | bps math |

Desk-side mapping: a missing price becomes `NoPrice`; a stale timestamp becomes `StalePrice`; non-positive becomes
`PriceNotPositive`.

---

## 6. Events

| Event | Data |
| --- | --- |
| `asset_registered` | `asset` |
| `price_set` | `asset, price, timestamp, source` |
| `max_move_set` | `bps` |
| `admin_changed` | `new_admin` |
| `upgraded` | `new_wasm_hash` |

Topics use `(Symbol("oracle"), Symbol("price_set"))`, matching the desk's event convention so the indexer's filter and
decoder are uniform.

---

## 7. Tests (minimum 10)

1. Constructor stores config; decimals/resolution immutable after deploy (no setter exists).
2. `register_asset` twice → `AssetAlreadyRegistered`; non-admin → `Unauthorized`; 21st asset → `TooManyAssets`.
3. `set_price` normalises `1699999999` to the resolution bucket.
4. `lastprice` returns the newest point; `price(asset, exact ts)` returns it; `price(asset, ts+1)` normalises and returns it;
   `price(asset, ts - resolution)` returns `None` if not stored.
5. `prices(asset, 3)` returns newest-first, length ≤ 3; `n = 0` clamps to 1; `n = 10_000` clamps to 100.
6. Unknown asset: every view returns `None`; `set_price` reverts `AssetNotRegistered`.
7. `price = 0` and negative → `PriceNotPositive`.
8. Timestamp more than skew in the future → `FutureTimestamp`.
9. Move guard: 20% move with `max_move_bps = 1000` → `PriceMoveTooLarge`; 5% passes.
10. Pruning: writing `max_history + 5` points deletes the oldest and keeps `count == max_history`.
11. TTL: after advancing the ledger by 20 days, the series entry is still live.
12. SEP-40 ABI: a consumer contract (the desk in its own tests) can read `lastprice` with the exact expected types.

---

## 8. Production feed mapping

The desk's `CollateralConfig` stores `(oracle, asset, decimals)`. To move from the demo feed to production:

| Feed | Registration |
| --- | --- |
| **Reflector** (SEP-40, CEX/DEX/FX) | `set_collateral(admin, TBILL_SAC, REFLECTOR_ID, Asset::Stellar(TBILL_SAC), maintenance, max_haircut, max_age, true)` |
| **RedStone on Stellar** (47–55 feeds, 18+ SEP-40 mainnet) | same shape with the RedStone feed address for the asset |
| **apstar_oracle (demo)** | `Asset::Other(Symbol("TBILL"))` is also acceptable for a non-SAC mock |

Before registering any feed, run the verification script:

```bash
# Read the actual interface values before trusting an address
stellar contract invoke --id <FEED_ID> --network mainnet -- decimals
stellar contract invoke --id <FEED_ID> --network mainnet -- assets
stellar contract invoke --id <FEED_ID> --network mainnet -- lastprice \
  --asset '{"stellar":"<SAC_ADDRESS>"}'
```

Recording the output in `deployments/testnet.json` (as `feeds.demo`/`feeds.production`) is part of the verify page.

**UNVERIFIED:** exact current RedStone/Reflector contract addresses and per-asset coverage. The research notes
`CCYOZJ…RN63` (Reflector testnet) and `CBIHT4…6BK3` (RedStone testnet, as used by Beacon) but explicitly says to verify
before use. Do not hardcode these; resolve and record them at deployment time.

---

## 9. Publishing NAV in the demo

The demo issuer publishes NAV through a script using the desk admin key (the same local key that deployed the oracle),
so no wallet juggling is needed during the video:

```bash
# scripts/run-demo.sh excerpt
stellar contract invoke --id "$ORACLE_ID" --source "$ISSUER" --network testnet -- \
  set_price \
  --asset '{"Other":"TBILL"}' \
  --price 100000000000000 \
  --timestamp "$(date +%s)"

# NAV shock for the margin-call scene
stellar contract invoke --id "$ORACLE_ID" --source "$ISSUER" --network testnet -- \
  set_price --asset '{"Other":"TBILL"}' --price 97000000000000 --timestamp "$(date +%s)"
```

The issuer console UI performs the same call from a connected wallet (the oracle admin), showing the price, timestamp
and the resulting age. See `05-test-assets-and-issuer.md §6`.

---

## 10. Design rationale and limits

| Decision | Why |
| --- | --- |
| Separate contract instead of storing NAV in the desk | Keeps the desk feed-agnostic and mirrors the production architecture (SEP-40 consumer) |
| One ledger entry per point | Avoids entry-size limits, makes `lastprice` O(1), allows pruning |
| Admin-published, no aggregation | The demo needs deterministic values, including a deliberate shock |
| Immutable decimals/resolution | SEP-40 consumers cache these assumptions |
| Optional move guard | Fat-finger protection for production; disabled for the shock demo |
| No access-control on views | SEP-40 consumers must be able to read without auth |

**Known limitation:** a single admin key controls the NAV. In production the desk points at an aggregator with multiple
sources and the issuer's published NAV; doc 13 records this as an accepted hackathon risk with a mitigation plan.
