#!/usr/bin/env bash
# Deploys apstar_oracle and apstar_desk to Stellar testnet, registers the demo
# assets, authorizes the desk, publishes the first NAV and writes
# deployments/testnet.json. Idempotent: existing contracts and registrations are
# reused.
#
# Prerequisites: pnpm bootstrap, pnpm issue-assets, and pnpm install.

set -euo pipefail

if [ -f .env.local ]; then
  set -a
  # shellcheck disable=SC1091
  . ./.env.local
  set +a
fi

PREFIX="${APSTAR_KEY_PREFIX:-apstar-}"
NETWORK="testnet"
RPC_URL="${RPC_URL:-https://soroban-testnet.stellar.org}"
WASM_DIR="target/wasm32v1-none/release"
MANIFEST="deployments/testnet.json"
NAV_PAR="100000000000000"

if [ ! -f "$MANIFEST" ]; then
  echo "ERROR: $MANIFEST missing. Run pnpm bootstrap and pnpm issue-assets first." >&2
  exit 1
fi

# Read public values from the manifest (never secrets).
read -r DEPLOYER_G ISSUER_G LENDER_G BORROWER_G FEE_RECIPIENT_G TBILL_SAC TUSDC_SAC FEE_BPS MAX_NAV_AGE GRACE MARGIN_DEADLINE HOLD_TIMEOUT MIN_ACCRUAL <<EOF
$(node -e '
const m = require("./deployments/testnet.json");
const r = m.roles || {};
const a = m.assets || {};
const p = m.params || {};
console.log([
  r.deployer, r.issuer, r.lender, r.borrower, r.feeRecipient,
  a.TBILL && a.TBILL.sac, a.TUSDC && a.TUSDC.sac,
  p.feeBps ?? 1000, p.maxNavAgeSecs ?? 129600, p.graceSecs ?? 60,
  p.marginDeadlineSecs ?? 3600, p.holdTimeoutSecs ?? 2592000, p.minAccrualSecs ?? 86400,
].join(" "));
')
EOF

for value in "$DEPLOYER_G" "$ISSUER_G" "$TBILL_SAC" "$TUSDC_SAC" "$FEE_RECIPIENT_G"; do
  if [ -z "$value" ]; then
    echo "ERROR: manifest is missing roles/assets. Run pnpm bootstrap and pnpm issue-assets." >&2
    exit 1
  fi
done

invoke_write() {
  local id="$1" source_key="$2"; shift 2
  stellar contract invoke --id "$id" --source "$source_key" --network "$NETWORK" -- "$@" 2>&1
}

extract_tx() {
  grep -oE '[0-9a-f]{64}' | tail -1 || true
}

invoke_read() {
  local id="$1"; shift
  stellar contract invoke --id "$id" --source "${PREFIX}deployer" --network "$NETWORK" -- "$@" 2>/dev/null
}

save_contract() {
  local name="$1" alias="$2" id="$3" wasm_hash="$4" tx="$5"
  CONTRACT_NAME="$name" CONTRACT_ALIAS="$alias" CONTRACT_ID="$id" CONTRACT_WASM_HASH="$wasm_hash" CONTRACT_TX="$tx" \
  node <<'NODE'
const fs = require("node:fs");
const path = "deployments/testnet.json";
const m = JSON.parse(fs.readFileSync(path, "utf8"));
m.deployedAt = new Date().toISOString();
m.contracts = m.contracts || {};
m.contracts[process.env.CONTRACT_NAME] = {
  id: process.env.CONTRACT_ID,
  alias: process.env.CONTRACT_ALIAS,
  wasmHash: process.env.CONTRACT_WASM_HASH,
  deployTx: process.env.CONTRACT_TX || "",
};
fs.writeFileSync(path, JSON.stringify(m, null, 2) + "\n");
NODE
}

# 1) Build wasm if missing.
if [ ! -f "$WASM_DIR/apstar_desk.wasm" ] || [ ! -f "$WASM_DIR/apstar_oracle.wasm" ]; then
  echo "Building contracts..."
  stellar contract build
fi
DESK_WASM_HASH="$(sha256sum "$WASM_DIR/apstar_desk.wasm" | awk '{print $1}')"
ORACLE_WASM_HASH="$(sha256sum "$WASM_DIR/apstar_oracle.wasm" | awk '{print $1}')"

PARAMS_JSON="{\"max_nav_age_secs\":${MAX_NAV_AGE},\"grace_secs\":${GRACE},\"margin_deadline_secs\":${MARGIN_DEADLINE},\"hold_timeout_secs\":${HOLD_TIMEOUT},\"min_accrual_secs\":${MIN_ACCRUAL},\"min_principal\":\"100000000\"}"

# 2) Deploy oracle if needed.
ORACLE_ID="$(node -e 'const m=require("./deployments/testnet.json");console.log(m.contracts?.oracle?.id||"")')"
ORACLE_TX="$(node -e 'const m=require("./deployments/testnet.json");console.log(m.contracts?.oracle?.deployTx||"")')"
if [ -n "$ORACLE_ID" ] && invoke_read "$ORACLE_ID" decimals >/dev/null; then
  echo "Oracle exists: $ORACLE_ID"
else
  echo "Deploying oracle..."
  ORACLE_OUT="$(stellar contract deploy \
    --wasm "$WASM_DIR/apstar_oracle.wasm" \
    --source "${PREFIX}deployer" --network "$NETWORK" --alias apstar_oracle \
    -- --admin "$ISSUER_G" --decimals 14 --resolution 300 --max_move_bps 0 --max_history 288 2>&1)"
  ORACLE_ID="$(echo "$ORACLE_OUT" | grep -oE 'C[A-Z2-7]{55}' | tail -1)"
  ORACLE_TX="$(echo "$ORACLE_OUT" | grep -oE '[0-9a-f]{64}' | tail -1 || true)"
  if [ -z "$ORACLE_ID" ]; then
    echo "ERROR: could not parse oracle id from deploy output:" >&2
    echo "$ORACLE_OUT" >&2
    exit 1
  fi
  echo "Oracle deployed: $ORACLE_ID (tx ${ORACLE_TX:-unknown})"
  save_contract oracle apstar_oracle "$ORACLE_ID" "$ORACLE_WASM_HASH" "$ORACLE_TX"
fi

# 3) Deploy desk if needed.
DESK_ID="$(node -e 'const m=require("./deployments/testnet.json");console.log(m.contracts?.desk?.id||"")')"
DESK_TX="$(node -e 'const m=require("./deployments/testnet.json");console.log(m.contracts?.desk?.deployTx||"")')"
if [ -n "$DESK_ID" ] && invoke_read "$DESK_ID" version >/dev/null; then
  echo "Desk exists: $DESK_ID"
else
  echo "Deploying desk..."
  DESK_OUT="$(stellar contract deploy \
    --wasm "$WASM_DIR/apstar_desk.wasm" \
    --source "${PREFIX}deployer" --network "$NETWORK" --alias apstar_desk \
    -- --admin "$DEPLOYER_G" --fee_bps "$FEE_BPS" --fee_recipient "$FEE_RECIPIENT_G" --params "$PARAMS_JSON" 2>&1)"
  DESK_ID="$(echo "$DESK_OUT" | grep -oE 'C[A-Z2-7]{55}' | tail -1)"
  DESK_TX="$(echo "$DESK_OUT" | grep -oE '[0-9a-f]{64}' | tail -1 || true)"
  if [ -z "$DESK_ID" ]; then
    echo "ERROR: could not parse desk id from deploy output:" >&2
    echo "$DESK_OUT" >&2
    exit 1
  fi
  echo "Desk deployed: $DESK_ID (tx ${DESK_TX:-unknown})"
  save_contract desk apstar_desk "$DESK_ID" "$DESK_WASM_HASH" "$DESK_TX"
fi

CASH_TX=""
COLLATERAL_TX=""
ORACLE_REGISTER_TX=""
PUBLISH_NAV_TX=""
DESK_AUTH_TX=""

# 4) Register cash and collateral.
if invoke_read "$DESK_ID" get_cash_config --token "$TUSDC_SAC" | grep -q "decimals"; then
  echo "Cash token already registered"
else
  echo "Registering cash token..."
  CASH_TX="$(invoke_write "$DESK_ID" "${PREFIX}deployer" set_cash_token \
    --admin "$DEPLOYER_G" --token "$TUSDC_SAC" --enabled true | extract_tx)"
  echo "Cash registration tx ${CASH_TX:-unknown}"
fi

if invoke_read "$DESK_ID" get_collateral_config --token "$TBILL_SAC" | grep -q "decimals"; then
  echo "Collateral already registered"
else
  echo "Registering collateral..."
  COLLATERAL_TX="$(invoke_write "$DESK_ID" "${PREFIX}deployer" set_collateral \
    --admin "$DEPLOYER_G" --token "$TBILL_SAC" --oracle "$ORACLE_ID" \
    --asset '{"Other":"TBILL"}' --maintenance_bps 100 --max_haircut_bps 1000 \
    --max_nav_age_secs 0 --enabled true | extract_tx)"
  echo "Collateral registration tx ${COLLATERAL_TX:-unknown}"
fi

# 5) Register TBILL on the oracle and publish NAV 1.0000.
if invoke_read "$ORACLE_ID" assets | grep -q "TBILL"; then
  echo "TBILL already registered on oracle"
else
  echo "Registering TBILL on oracle..."
  ORACLE_REGISTER_TX="$(invoke_write "$ORACLE_ID" "${PREFIX}issuer" register_asset \
    --admin "$ISSUER_G" --asset '{"Other":"TBILL"}' | extract_tx)"
  echo "Oracle asset registration tx ${ORACLE_REGISTER_TX:-unknown}"
fi

LAST_PRICE="$(invoke_read "$ORACLE_ID" lastprice --asset '{"Other":"TBILL"}')"
if echo "$LAST_PRICE" | grep -q "$NAV_PAR"; then
  echo "NAV already at 1.0000"
else
  echo "Publishing NAV 1.0000..."
  PUBLISH_NAV_TX="$(invoke_write "$ORACLE_ID" "${PREFIX}issuer" set_price \
    --admin "$ISSUER_G" --asset '{"Other":"TBILL"}' \
    --price "$NAV_PAR" --timestamp "$(date +%s)" | extract_tx)"
  echo "NAV publish tx ${PUBLISH_NAV_TX:-unknown}"
fi

# 6) Authorize the desk on the TBILL SAC.
if [ "$(invoke_read "$TBILL_SAC" authorized --id "$DESK_ID" | tr -d '[:space:]')" = "true" ]; then
  echo "Desk already authorized on TBILL SAC"
else
  echo "Authorizing desk on TBILL SAC..."
  DESK_AUTH_TX="$(invoke_write "$TBILL_SAC" "${PREFIX}issuer" set_authorized --id "$DESK_ID" --authorize true | extract_tx)"
  echo "Desk authorization tx ${DESK_AUTH_TX:-unknown}"
fi

DEPLOY_LEDGER="$(curl -fsS --max-time 20 "$RPC_URL" -H 'Content-Type: application/json' \
  -d '{"jsonrpc":"2.0","id":1,"method":"getLatestLedger"}' | grep -oE '"sequence":[0-9]+' | head -1 | grep -oE '[0-9]+' || true)"

# 7) Update the manifest with public values only.
ORACLE_ID="$ORACLE_ID" ORACLE_TX="$ORACLE_TX" ORACLE_WASM_HASH="$ORACLE_WASM_HASH" \
DESK_ID="$DESK_ID" DESK_TX="$DESK_TX" DESK_WASM_HASH="$DESK_WASM_HASH" \
DEPLOY_LEDGER="${DEPLOY_LEDGER:-0}" \
CASH_TX="$CASH_TX" COLLATERAL_TX="$COLLATERAL_TX" ORACLE_REGISTER_TX="$ORACLE_REGISTER_TX" \
PUBLISH_NAV_TX="$PUBLISH_NAV_TX" DESK_AUTH_TX="$DESK_AUTH_TX" \
node <<'NODE'
const fs = require("node:fs");
const path = "deployments/testnet.json";
const m = JSON.parse(fs.readFileSync(path, "utf8"));
m.deployedAt = new Date().toISOString();
m.deployLedger = Number(process.env.DEPLOY_LEDGER || 0);
m.contracts = m.contracts || {};
m.contracts.oracle = {
  id: process.env.ORACLE_ID,
  alias: "apstar_oracle",
  wasmHash: process.env.ORACLE_WASM_HASH,
  deployTx: process.env.ORACLE_TX || "",
};
m.contracts.desk = {
  id: process.env.DESK_ID,
  alias: "apstar_desk",
  wasmHash: process.env.DESK_WASM_HASH,
  deployTx: process.env.DESK_TX || "",
};
m.feeds = m.feeds || {};
m.feeds.demo = {
  oracle: process.env.ORACLE_ID,
  asset: { other: "TBILL" },
  decimals: 14,
  resolution: 300,
};
m.setupTxs = m.setupTxs || {};
const record = (key, value) => {
  if (value && /^[0-9a-f]{64}$/.test(value)) m.setupTxs[key] = value;
};
record("cashRegistration", process.env.CASH_TX);
record("collateralRegistration", process.env.COLLATERAL_TX);
record("oracleRegisterAsset", process.env.ORACLE_REGISTER_TX);
record("publishNav", process.env.PUBLISH_NAV_TX);
record("deskAuthorization", process.env.DESK_AUTH_TX);
fs.writeFileSync(path, JSON.stringify(m, null, 2) + "\n");
NODE

echo
echo "Oracle: $ORACLE_ID  wasm $ORACLE_WASM_HASH"
echo "Desk:   $DESK_ID  wasm $DESK_WASM_HASH"
echo "Updated $MANIFEST"
