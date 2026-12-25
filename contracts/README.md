# Contracts

Two Soroban contracts and one test token, written against the frozen specs in
[`docs/03`](../docs/03-desk-contract-spec.md) and [`docs/04`](../docs/04-oracle-contract-spec.md).

```
contracts/
├── apstar-desk/        # term repo book, atomic DvP, margin, holds, close-out
│   └── src/{lib,types,errors,math,storage,oracle,compliance,admin,offer,trade,test}.rs
├── apstar-oracle/      # SEP-40 demo NAV feed (bounded history, optional move guard)
│   └── src/{lib,types,errors,storage,test}.rs
└── mock-collateral/    # token without `authorized()`, proves the documented fail-open path
```

- Package `apstar-desk`, lib `apstar_desk`, artifact `apstar_desk.wasm`
- Package `apstar-oracle`, lib `apstar_oracle`, artifact `apstar_oracle.wasm`
- Workspace pinned to `soroban-sdk = "30.1.0"`, target `wasm32v1-none`

## Build, test, lint

```bash
rustup target add wasm32v1-none

cargo fmt --all -- --check
cargo clippy --workspace --all-targets -- -D warnings
cargo test --workspace

stellar contract build
ls target/wasm32v1-none/release/*.wasm
```

> **Status:** this code was written in an environment without a Rust toolchain, so it has **not** been
> compiled. The structure, math, storage keys and ABI follow the specs exactly; expect the usual
> first-build cleanup (clippy style lints, any SDK client-method naming drift) on a machine with Rust.
> Nothing else in the repository depends on it yet, so the web app's fixture mode remains unaffected.

## Desk API (29 entrypoints)

| Group | Functions |
| --- | --- |
| Lifecycle | `__constructor`, `version`, `get_config`, `is_paused` |
| Admin | `set_cash_token`, `set_collateral`, `set_fee`, `set_params`, `set_paused`, `upgrade` |
| Offers | `post_offer`, `cancel_offer` |
| Trades | `open`, `close`, `margin_call`, `top_up`, `roll`, `claim_default`, `release_hold` |
| Views | `quote`, `get_offer`, `get_trade`, `get_cash_config`, `get_collateral_config`, `list_offer_ids`, `list_trade_ids`, `stats`, `reconcile`, `next_ids` |

Events use the `(apstar, <event>)` topic pair and typed payload structs; the oracle uses `(oracle, <event>)`.

## The demo sequence (docs/02 §14)

```bash
# 1. oracle NAV = 1.0000
stellar contract invoke --id "$ORACLE_ID" --source issuer --network testnet -- \
  set_price --admin "$ISSUER_G" --asset '{"other":"TBILL"}' \
  --price 100000000000000 --timestamp "$(date +%s)"

# 2. lender escrows 100,000 TUSDC
stellar contract invoke --id "$DESK_ID" --source lender --network testnet -- \
  post_offer --maker "$LENDER_G" --cash_token "$TUSDC_SAC" --collateral_token "$TBILL_SAC" \
  --principal_max 1000000000000 --min_fill 0 --rate_bps 525 --haircut_bps 200 \
  --term_secs 604800 --expiry_ts "$(( $(date +%s) + 86400 ))"

# 3. borrower opens: 102,000 TBILL in, 100,000 TUSDC out, one transaction
stellar contract invoke --id "$DESK_ID" --source borrower --network testnet -- \
  open --borrower "$BORROWER_G" --offer_id 1 --principal 1000000000000

# 4. NAV shock to 0.97, margin call, top-up 2,138.8960482 TBILL
stellar contract invoke --id "$ORACLE_ID" --source issuer --network testnet -- \
  set_price --admin "$ISSUER_G" --asset '{"other":"TBILL"}' \
  --price 97000000000000 --timestamp "$(date +%s)"
stellar contract invoke --id "$DESK_ID" --source lender --network testnet -- \
  margin_call --lender "$LENDER_G" --trade_id 1
stellar contract invoke --id "$DESK_ID" --source borrower --network testnet -- \
  top_up --borrower "$BORROWER_G" --trade_id 1 --amount 21388960482

# 5. repay 100,014.5833333 TUSDC and get 104,138.8960482 TBILL back
stellar contract invoke --id "$DESK_ID" --source borrower --network testnet -- \
  close --borrower "$BORROWER_G" --trade_id 1
```

The full deployment and evidence flow is in [`docs/10-deployment-runbook.md`](../docs/10-deployment-runbook.md).

## Implementation notes

- **Math** uses `I256` for every widening step; ceilings and floors follow `docs/02 §5` exactly.
  Top-up is the two-step form (`required value`, then `required units`) — never collapsed.
- **Escrow** is tracked per cash token plus a derived instance total for `stats()`. The per-token entry is
  the authoritative one; `reconcile()` compares it with the token balance.
- **Compliance** calls `try_authorized` through `StellarAssetClient` and treats a failed invocation as
  "not a SAC → unrestricted", as specified. Delivery to an unauthorised recipient becomes a `Hold`
  (up to two per trade) instead of reverting the repayment.
- **Holds** store `reason`, `since` and `timeout_secs`; `release_hold` is permissionless and falls back to
  the original owner after the timeout.
- **TTL** is bumped on every mutation: offers to `expiry + 30d`, trades to
  `maturity + grace + hold_timeout + 30d`, registries to 180d, all with a 30-day threshold.
- **No admin path to funds**: admin functions only touch registry/config; the contract never calls
  `mint`, `clawback` or `set_authorized`.
