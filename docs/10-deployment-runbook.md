# 10 · Deployment runbook

**Status:** ✅ frozen · **Owner:** ops · **Applies to:** Stellar testnet + Vercel + Render/Neon Postgres

This is a copy-paste runbook. It takes a clean checkout to a fully verifiable testnet deployment in about 45–60 minutes
the first time, and ~10 minutes on a re-run. Every step records what it produced so the next step can assert it.

> Never put a secret in `deployments/`, `evidence/`, the README or the repo. Secrets live only in `.env.local`
> (git-ignored) or CI secrets.

---

## 0. Preflight

| Requirement | Check | Expected |
| --- | --- | --- |
| Rust stable | `rustc --version` | ≥ 1.8x |
| wasm target | `rustup target list --installed` | includes `wasm32v1-none` |
| Stellar CLI | `stellar --version` | ≥ 30.0.1 |
| Node | `node --version` | ≥ 22.12 |
| pnpm | `pnpm --version` | ≥ 10 |
| Postgres | `psql "$DATABASE_URL" -c 'select 1'` | `1` |
| Network | `curl -s https://soroban-testnet.stellar.org/health` | `{"status":"healthy"}` |

```bash
rustup target add wasm32v1-none
cargo install --locked stellar-cli --version 30.0.1   # or newer 30.x
corepack enable && corepack prepare pnpm@10 --activate
```

---

## 1. Environment file

Create `.env.local` (git-ignored) from `.env.example`:

```bash
# ---- network ----
NEXT_PUBLIC_NETWORK=testnet
NEXT_PUBLIC_RPC_URL=https://soroban-testnet.stellar.org
NEXT_PUBLIC_HORIZON_URL=https://horizon-testnet.stellar.org

# ---- database / server ----
DATABASE_URL=postgres://user:pass@host/apstar?sslmode=require
CRON_SECRET=<generate: openssl rand -hex 32>
INDEXER_START_LEDGER=0                 # set after deploy
INDEXER_SOURCE=<a funded G address used for read-only simulation>
REDSTONE_MAINNET_FEED=                 # optional, verify before use

# ---- local-only demo keys (never committed) ----
DEPLOYER_SECRET=S...
ISSUER_SECRET=S...              # TBILL issuer (flags = 11, oracle admin)
CASH_ISSUER_SECRET=S...         # TUSDC issuer (no flags)
FEE_RECIPIENT_SECRET=S...
LENDER_SECRET=S...
BORROWER_SECRET=S...
```

`.env.example` lists the same keys with empty values and comments. `NEXT_PUBLIC_*` values are public by definition; no
secret may use that prefix.

---

## 2. Identities and funds

```bash
set -a; source .env.local; set +a

stellar keys generate deployer --network testnet --fund   # writes to ~/.config/stellar
stellar keys generate issuer   --network testnet --fund
stellar keys generate cashissuer --network testnet --fund
stellar keys generate lender   --network testnet --fund
stellar keys generate borrower --network testnet --fund
stellar keys generate fees     --network testnet --fund

stellar keys address deployer
stellar keys address issuer
# ... record each public key
```

If `--fund` fails (Friendbot rate limit), fund manually and retry:

```bash
curl -s "https://friendbot.stellar.org?addr=$PUBLIC_KEY" | jq -r '.hash'
```

Assert each account has ≥ 20 XLM before proceeding.

### 2.1 Mirror keys into `.env.local`

The scripts need secrets in env; copy from the CLI keystore (`stellar keys show <name>`) into `.env.local`. Do not
echo them to the terminal history in a shared session.

---

## 3. Assets, flags and authorizations

```bash
pnpm tsx scripts/issue-assets.ts           # implements doc 05 §3, idempotent
```

It performs: TBILL issuer flags → TBILL trustlines → trustline authorization → both SAC deploys (TBILL from the
transfer agent, TUSDC from the separate cash issuer) → desk authorization (after step 4) → mints from the correct
issuer → writes `deployments/testnet.json` (assets + roles).

Because the desk address does not exist until step 4, `issue-assets.ts` writes a placeholder and
`scripts/authorize-desk.sh` (run after deploy) completes the SAC authorization.

Verify:

```bash
curl -s "$HORIZON/accounts/$ISSUER_G" | jq '.flags'
# { auth_required: true, auth_revocable: true, auth_immutable: false, auth_clawback_enabled: true }
curl -s "$HORIZON/accounts/$CASH_ISSUER_G" | jq '.flags'
# all false — the cash token stays open
```

---

## 4. Build and deploy contracts

> The commands below are the canonical sequence. `scripts/deploy-testnet.sh` wraps them, is idempotent, and writes
> `deployments/testnet.json`; run it or follow the steps by hand, but do not invent a different order.

```bash
cargo fmt --all -- --check
cargo clippy --workspace --all-targets -- -D warnings
cargo test --workspace

stellar contract build
ls -lh target/wasm32v1-none/release/*.wasm
```

Deploy the oracle first, then the desk (the desk's constructor does not need the oracle, but registration does):

```bash
ORACLE_ID=$(stellar contract deploy \
  --wasm target/wasm32v1-none/release/apstar_oracle.wasm \
  --source deployer --network testnet --alias apstar_oracle \
  -- \
  --admin "$ISSUER_G" \
  --decimals 14 \
  --resolution 300 \
  --max_move_bps 0 \
  --max_history 288 | tail -n1)

DESK_ID=$(stellar contract deploy \
  --wasm target/wasm32v1-none/release/apstar_desk.wasm \
  --source deployer --network testnet --alias apstar_desk \
  -- \
  --admin "$DEPLOYER_G" \
  --fee_bps 1000 \
  --fee_recipient "$FEE_RECIPIENT_G" \
  --params "{\"max_nav_age_secs\":129600,\"grace_secs\":60,\"margin_deadline_secs\":3600,\"hold_timeout_secs\":2592000,\"min_accrual_secs\":86400,\"min_principal\":\"100000000\"}" \
  | tail -n1)

echo "$ORACLE_ID $DESK_ID"
```

Notes:

- Constructor arguments come **after** `--`. Structs are passed as JSON with `i128`/`u128` fields as strings
  (for example `"min_principal":"100000000"`); enums use capitalized variant names, e.g. `{"Other":"TBILL"}` or
  `{"Stellar":"C..."}`.
- With `stellar-cli` v30, reads also need `--source <key>` (for example `--source apstar-deployer`), and the tx hash is
  printed on stderr — capture `2>&1` when parsing deploy output.
- The demo uses `grace_secs: 60` so the default scene can be recorded in real time; production guidance is 3,600.
- Record the deploy tx hashes from the CLI output (or query them) for evidence.
- Compute wasm hashes for the manifest:

```bash
sha256sum target/wasm32v1-none/release/apstar_desk.wasm
sha256sum target/wasm32v1-none/release/apstar_oracle.wasm
```

### 4.1 Register assets and collateral

```bash
# Cash token
stellar contract invoke --id "$DESK_ID" --source deployer --network testnet -- \
  set_cash_token --admin "$DEPLOYER_G" --token "$TUSDC_SAC" --enabled true

# Register TBILL as collateral, pointing at our demo oracle
stellar contract invoke --id "$DESK_ID" --source deployer --network testnet -- \
  set_collateral --admin "$DEPLOYER_G" \
  --token "$TBILL_SAC" \
  --oracle "$ORACLE_ID" \
  --asset '{"Other":"TBILL"}' \
  --maintenance_bps 100 \
  --max_haircut_bps 1000 \
  --max_nav_age_secs 0 \
  --enabled true

# Register the TBILL asset on the oracle and publish the first NAV
stellar contract invoke --id "$ORACLE_ID" --source issuer --network testnet -- \
  register_asset --admin "$ISSUER_G" --asset '{"Other":"TBILL"}'
stellar contract invoke --id "$ORACLE_ID" --source issuer --network testnet -- \
  set_price --admin "$ISSUER_G" --asset '{"Other":"TBILL"}' \
  --price 100000000000000 --timestamp "$(date +%s)"
```

If the CLI rejects an enum/struct argument, use the generated TypeScript bindings through
`pnpm tsx scripts/register.ts` (same calls, typed). Prefer the script for complex arguments; record its hashes.

### 4.2 Authorize the desk on the collateral SAC

```bash
stellar contract invoke --id "$TBILL_SAC" --source issuer --network testnet -- \
  set_authorized --id "$DESK_ID" --authorize true

stellar contract invoke --id "$TBILL_SAC" --source deployer --network testnet -- authorized --id "$DESK_ID"
# true
```

### 4.3 Generate bindings

```bash
stellar contract bindings typescript --id "$DESK_ID" --network testnet \
  --output-dir packages/bindings/desk --overwrite
stellar contract bindings typescript --id "$ORACLE_ID" --network testnet \
  --output-dir packages/bindings/oracle --overwrite
stellar contract bindings typescript --id "$TBILL_SAC" --network testnet \
  --output-dir packages/bindings/tbill --overwrite
```

Commit the generated packages. If the CLI flag differs in your version, run
`stellar contract bindings typescript --help` and use the printed `--id`/`--contract-id` equivalent; note it in the
commit message.

---

## 5. Deployment manifest

`deployments/testnet.json` is the single source of truth for addresses. Public keys only.

```json
{
  "network": "testnet",
  "networkPassphrase": "Test SDF Network ; September 2015",
  "deployedAt": "2026-12-28T18:12:00Z",
  "deployLedger": 1234567,
  "contracts": {
    "desk": { "id": "<DESK_ID>", "alias": "apstar_desk", "wasmHash": "<WASM_HASH>", "deployTx": "<TX_HASH>" },
    "oracle": { "id": "<ORACLE_ID>", "alias": "apstar_oracle", "wasmHash": "<WASM_HASH>", "deployTx": "<TX_HASH>" }
  },
  "assets": {
    "TBILL": { "code": "TBILL", "issuer": "<ISSUER_G>", "sac": "<TBILL_SAC>", "flags": 11, "decimals": 7 },
    "TUSDC": { "code": "TUSDC", "issuer": "<CASH_ISSUER_G>", "sac": "<TUSDC_SAC>", "flags": 0, "decimals": 7 }
  },
  "roles": {
    "issuer": "<ISSUER_G>",
    "cashIssuer": "<CASH_ISSUER_G>",
    "deployer": "<DEPLOYER_G>",
    "lender": "<LENDER_G>",
    "borrower": "<BORROWER_G>",
    "feeRecipient": "<FEE_RECIPIENT_G>"
  },
  "params": {
    "feeBps": 1000,
    "maxNavAgeSecs": 129600,
    "graceSecs": 60,
    "marginDeadlineSecs": 3600,
    "holdTimeoutSecs": 2592000,
    "minAccrualSecs": 86400
  },
  "feeds": {
    "demo": { "oracle": "<ORACLE_ID>", "asset": { "other": "TBILL" }, "decimals": 14, "resolution": 300 },
    "production": { "provider": "RedStone/Reflector", "verified": false, "note": "resolve and verify before use" }
  }
}
```

Optional fields also accepted by the schema: `assets.<CODE>.sacDeployTx` (SAC deploy hash), `mintTxs` (role → tx hash),
and `setupTxs` (flat map of setup hashes such as `issuerFlags`, `trustline.*`, `trustlineAuthorization.*`,
`cashRegistration`, `collateralRegistration`, `oracleRegisterAsset`, `publishNav`, `deskAuthorization`).

Validate it with `pnpm tsx scripts/check-deployment.ts` (schema in `packages/config/deployment.ts`). The app refuses to
build with missing required fields.

---

## 6. Database

```bash
pnpm --filter @apstar/web db:generate      # if schema changed
pnpm db:migrate
pnpm seed-parties                          # labels/roles from the manifest
```

Set `INDEXER_START_LEDGER` to `deployLedger - 1`, then run one tick:

```bash
pnpm indexer:once                          # the root script sets the react-server conditions
psql "$DATABASE_URL" -c "select last_ledger, last_error from indexer_state"
```

Backfill until caught up (each tick is bounded to 10 RPC pages):

```bash
for i in $(seq 1 20); do pnpm indexer:once; done
```

---

## 7. Web app deployment (Vercel)

1. Import the GitHub repo and set **Root Directory to `dashboard`**. The checked-in `dashboard/vercel.json` sets
   `framework: nextjs`, `installCommand: pnpm install --frozen-lockfile` and `buildCommand: pnpm build`. pnpm finds
   the workspace root through `pnpm-workspace.yaml` and installs all workspace packages. Do not use the repo root as
   the Root Directory: there is no `next.config.js` there.
2. Node 22. The build runs `../scripts/publish-evidence.ts` as the `dashboard` prebuild step; it copies the manifest
   and `evidence/evidence.json` into `dashboard/`.
3. Environment variables (Production and Preview):
   - `NEXT_PUBLIC_DATA_SOURCE=chain`
   - `NEXT_PUBLIC_NETWORK=testnet`
   - `NEXT_PUBLIC_DESK_ID`, `NEXT_PUBLIC_ORACLE_ID`, `NEXT_PUBLIC_TBILL_SAC`, `NEXT_PUBLIC_TUSDC_SAC`
   - `NEXT_PUBLIC_TBILL_CODE=TBILL`, `NEXT_PUBLIC_TUSDC_CODE=TUSDC`, `NEXT_PUBLIC_ISSUER_ADDRESS`
   - `NEXT_PUBLIC_SITE_URL=https://<your-domain>` (used for metadata and the sitemap)
   - `DATABASE_URL` (Neon Postgres), `CRON_SECRET`
   - Optional: `INDEXER_START_LEDGER` (use `deployLedger - 1`), `INDEXER_SOURCE`, `REDSTONE_MAINNET_FEED`
   - Set all four contract IDs even though `deployments/testnet.json` is copied: the root layout validates them at
     build time in chain mode.
4. Keep `dashboard/vercel.json` (already committed):

```json
{
  "framework": "nextjs",
  "installCommand": "pnpm install --frozen-lockfile",
  "buildCommand": "pnpm build",
  "crons": [{ "path": "/api/indexer/run", "schedule": "0 0 * * *" }]
}
```

   Vercel **Hobby** accepts only daily cron schedules, so the checked-in schedule is daily. On Pro, change it to
   `* * * * *` for a minute tick. On Hobby, the browser calls `POST /api/indexer/sync` after each confirmed wallet
   action, so the read model updates without a minute cron.
5. Before the first deploy, run `pnpm db:migrate` against the Neon URL, then run one indexer tick with
   `pnpm indexer:once` (or wait for the cron).
6. Deploy, then hit `/api/health`, `/api/verify`, `/api/book` and `/` on the live URL. Health must be green, verify must
   report 63/63 transactions and 2/2 wasm matches, and the desk must show the open offer rows. Verify wraps RPC reads
   in timeouts, checks transactions with limited concurrency and caches a fully green result for 45 s; when RPC is
   down it returns an error quickly instead of hanging.
7. Add the production domain to the README and BUIDL.

Troubleshooting: if Vercel build fails with `Apstar configuration error`, one of the four `NEXT_PUBLIC_*_ID/SAC`
variables is missing. If Vercel rejects the deployment because of the cron schedule, confirm the Root Directory is
`dashboard` and the schedule is daily on Hobby. If RPC reads time out from your machine, the code retries; Vercel's
network normally has lower latency than the local build machine.

### 7.1 Evidence in the deployed app

`scripts/publish-evidence.ts` copies `evidence/evidence.json` to `dashboard/data/evidence.json` so the static verify page
can import it at build time. Re-run and redeploy after regenerating evidence. The `/api/verify` route re-reads chain
state; the imported file only supplies the list of hashes.

---

## 8. Evidence generation

```bash
./scripts/run-demo.sh                  # full lifecycle; appends transactions to evidence/evidence.json
./scripts/run-demo.sh --with-defaults  # + 60 s default scene and compliance-hold scene (waits ~2.5 min)
./scripts/run-demo.sh --offer-only     # post one open offer for the desk screen
pnpm tsx scripts/publish-evidence.ts
pnpm verify                            # exits 0 iff every hash is SUCCESS and wasm hashes match
```

Current testnet evidence: 63/63 transactions SUCCESS and 2/2 wasm hashes match. Re-run `pnpm publish:evidence`
after adding evidence and redeploy so the static verify page has the new list.

`evidence/evidence.json`:

```json
{
  "network": "testnet",
  "generatedAt": "2026-12-29T14:05:00Z",
  "contracts": [
    { "alias": "apstar_desk", "id": "<DESK_ID>", "wasmHash": "<WASM_HASH>", "deployTx": "<TX_HASH>" }
  ],
  "transactions": [
    { "key": "open_atomic_dvp", "txHash": "<TX_HASH>", "description": "Atomic open: 102,000 TBILL in, 100,000 TUSDC out", "expect": ["trade_opened"] }
  ]
}
```

Rules: keys are stable (the verify page groups by them); never reuse a key for a different action; never include a hash
you did not observe; regenerate after any redeploy.

---

## 9. Post-deploy smoke test (5 minutes)

```bash
# 1. Contracts respond
stellar contract invoke --id "$DESK_ID" --source apstar-deployer --network testnet -- version
stellar contract invoke --id "$DESK_ID" --source apstar-deployer --network testnet -- get_config
stellar contract invoke --id "$ORACLE_ID" --source apstar-deployer --network testnet -- lastprice --asset '{"Other":"TBILL"}'

# 2. API and app
curl -s "$APP_URL/api/health" | jq
curl -s "$APP_URL/api/book" | jq '.data | length'
curl -s "$APP_URL/api/verify" | jq '.data.summary'

# 3. Indexer
curl -s -X POST "$APP_URL/api/indexer/run" -H "Authorization: Bearer $CRON_SECRET" | jq
curl -s -X POST "$APP_URL/api/indexer/sync" | jq

# 4. Evidence
pnpm verify
```

Then run the browser QA script (doc 09 §10) against the live URL.

---

## 10. Rollback and redeploy

| Situation | Action |
| --- | --- |
| Bad web deploy | Vercel → previous deployment → Promote; no chain change |
| Bad contract logic | `upgrade(admin, old_wasm_hash)` (storage-compatible) or deploy a new instance and update the manifest + env |
| Corrupt read model | truncate tables, reset `indexer_state`, backfill |
| Evidence mismatch after redeploy | regenerate evidence and the deployment manifest; keep the old manifest under `deployments/archive/` for reference |
| Indexer stuck | check `indexer_state.last_error`; verify RPC; resume from `last_ledger` |

**Do not** `upgrade` in the last hour before submission unless the demo is broken. A working older contract beats a
fresh risk.

---

## 11. Troubleshooting

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| `Error(Contract, #15)` (StalePrice) | NAV older than `max_nav_age_secs` | Publish a fresh NAV (issuer) |
| `Error(Contract, #18)` (CounterpartyNotAuthorized) | Trustline/contract not authorized | Issuer console / `set_authorized` |
| `HostError: Error(Auth, InvalidAction)` | Wrong signer or missing `require_auth` | Check the source account and `env.auths()` in tests |
| `wasm32-unknown-unknown` warnings | Deprecated target | Use `wasm32v1-none` |
| `contract not found` on invoke | Wrong alias/ID or wrong network | `stellar contract alias ls`, check passphrase |
| Bindings compile errors after contract change | Stale generated package | Regenerate and rebuild the app |
| Tailwind classes missing | Tailwind 4 config not imported | `@import "tailwindcss"` + `@theme` (doc 08) |
| Next build fails on `window` | Wallet kit imported in a server component | `"use client"` + dynamic import |
| DB connection refused on Vercel | Neon cold start / wrong sslmode / wrong host | `lib/db` adds `sslmode=require` for non-local hosts; check the `db.error` code in `/api/health` (for example `28000` = SSL required, `28P01` = bad password, `ENOTFOUND` = wrong host), then check the IP allowlist |
| Cron 401 | `CRON_SECRET` mismatch | Re-set in Vercel and test with curl |
| Vercel build: no Next.js version detected | Root Directory left at repo root | Set Root Directory to `dashboard` |
| Vercel rejects cron schedule | Hobby rejects sub-daily cron | Use the checked-in daily schedule, or upgrade to Pro for `* * * * *` |
| Verify takes too long | RPC slow/down | Verify now times out per attempt and returns fast; retry or check `/api/health` |
| Balance 0 after transfer | Trustline missing/unauthorized | Create/authorize trustline |
| Faucet failure | Friendbot rate limit | Wait or transfer XLM from another funded account |

---

## 12. Deployment checklist

- [ ] Toolchain versions asserted
- [ ] Accounts funded; secrets only in `.env.local`
- [ ] Issuer flags set before trustlines
- [ ] Trustlines authorized; mints confirmed
- [ ] SACs deployed; desk authorized
- [ ] Contracts built, tested, clippy-clean
- [ ] Oracle + desk deployed in the submission window; IDs recorded
- [ ] Cash/collateral registered; NAV published
- [ ] Bindings generated and committed
- [ ] `deployments/testnet.json` validated and committed (public keys only)
- [ ] DB migrated; parties seeded; indexer caught up
- [ ] Vercel env set; cron enabled; `/api/health` green
- [ ] Evidence generated, published, verified
- [ ] Live smoke test + browser QA passed
- [ ] README updated with live URL, contract IDs, wasm hash, run commands
- [ ] Old manifests archived if redeployed
