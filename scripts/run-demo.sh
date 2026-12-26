#!/usr/bin/env bash
# Full live testnet lifecycle script (AP-054). Wraps scripts/run-demo.ts.
#   ./scripts/run-demo.sh                  offer, open, NAV shock, margin call, top-up, close
#   ./scripts/run-demo.sh --offer-only     post one open demo offer only
#   ./scripts/run-demo.sh --with-defaults  also run the default and hold scenes (waits ~2.5 min)
# Requires .env.local with the demo keys (pnpm bootstrap) and a deployed manifest.
set -euo pipefail

cd "$(dirname "$0")/.."
export NODE_OPTIONS="--dns-result-order=ipv4first ${NODE_OPTIONS:-}"

if [ ! -f .env.local ]; then
  echo "ERROR: .env.local is missing. Copy .env.example and run pnpm bootstrap." >&2
  exit 1
fi

pnpm demo "$@"

if [[ " $* " != *" --offer-only "* ]]; then
  pnpm verify
fi
