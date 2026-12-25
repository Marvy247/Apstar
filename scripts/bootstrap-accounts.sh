#!/usr/bin/env bash
# Generates and funds the six Apstar demo roles on Stellar testnet, then writes
# their public keys to deployments/testnet.json (roles section).
#
# Idempotent: existing keys are reused, missing keys are created and funded
# through Friendbot with retries. Secrets stay in the Stellar CLI keystore and
# are never printed or committed.

set -euo pipefail

PREFIX="${APSTAR_KEY_PREFIX:-apstar-}"
HORIZON="${HORIZON_URL:-https://horizon-testnet.stellar.org}"
FRIENDBOT="${FRIENDBOT_URL:-https://friendbot.stellar.org}"

ROLE_KEYS=(deployer issuer cashissuer lender borrower fees)
ROLE_NAMES=(deployer issuer cashIssuer lender borrower feeRecipient)

address_of() {
  stellar keys address "$1" 2>/dev/null | tr -d '[:space:]'
}

fund_account() {
  local addr="$1"
  if curl -fsS --max-time 20 "${HORIZON}/accounts/${addr}" >/dev/null 2>&1; then
    return 0
  fi
  local attempt
  for attempt in 1 2 3 4 5; do
    if curl -fsS --max-time 30 "${FRIENDBOT}/?addr=${addr}" >/dev/null 2>&1; then
      return 0
    fi
    echo "  Friendbot failed for ${addr} (attempt ${attempt}/5); retrying..." >&2
    sleep $((attempt * 2))
  done
  echo "ERROR: could not fund ${addr} through Friendbot" >&2
  return 1
}

declare -a PUBLIC_KEYS=()

for i in "${!ROLE_KEYS[@]}"; do
  role_key="${ROLE_KEYS[$i]}"
  key_name="${PREFIX}${role_key}"
  if ! stellar keys address "${key_name}" >/dev/null 2>&1; then
    echo "Generating ${key_name}..."
    stellar keys generate "${key_name}" --network testnet >/dev/null
  fi
  addr="$(address_of "${key_name}")"
  fund_account "${addr}"
  PUBLIC_KEYS[$i]="${addr}"
  echo "${ROLE_NAMES[$i]} ${addr}"
done

mkdir -p deployments
node - "${ROLE_NAMES[@]}" -- "${PUBLIC_KEYS[@]}" <<'NODE'
const fs = require("node:fs");
const args = process.argv.slice(2);
const sep = args.indexOf("--");
const names = args.slice(0, sep);
const keys = args.slice(sep + 1);
const path = "deployments/testnet.json";
let manifest = {};
if (fs.existsSync(path)) manifest = JSON.parse(fs.readFileSync(path, "utf8"));
manifest.network = "testnet";
manifest.networkPassphrase = "Test SDF Network ; September 2015";
manifest.roles = manifest.roles || {};
names.forEach((name, i) => { manifest.roles[name] = keys[i]; });
fs.mkdirSync("deployments", { recursive: true });
fs.writeFileSync(path, JSON.stringify(manifest, null, 2) + "\n");
NODE

echo "Wrote public keys to deployments/testnet.json"
