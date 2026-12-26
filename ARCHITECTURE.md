# Apstar architecture

A short version of `docs/01-architecture.md` for reviewers.

## Components

| Component | Path | Role |
| --- | --- | --- |
| Desk contract | `contracts/apstar-desk` | Custody, offers, atomic open, close, margin, top-up, roll, default, holds |
| Oracle contract | `contracts/apstar-oracle` | SEP-40 NAV prices, history, staleness |
| Shared math | `packages/shared` | Integer math, error copy, event and API schemas |
| Config | `packages/config` | Networks, manifest validation, env checks |
| Bindings | `packages/bindings/*` | Generated TypeScript clients for desk, oracle, TBILL SAC, TUSDC SAC |
| Web app + API | `dashboard/` | Next.js 16 pages, route handlers, Drizzle DB layer, indexer |
| Scripts | `scripts/` | Testnet bootstrap, deploy, asset checks, evidence verification |

## Data flow

```
Wallet (browser) ──sign──┐
                         ▼
Next.js UI ── /api/* ──► Route handlers ──► Postgres (read model)
   │                          │                    ▲
   │                          └── simulate/read ──┼── Soroban RPC
   │                                               │
   └── lib/chain/tx.ts ── sign → submit → poll ──► Stellar testnet
                                                    │
                                              apstar_desk ⇄ apstar_oracle
                                                │       │
                                           TBILL SAC  TUSDC SAC
```

## Read model

- `events` is keyed by `(tx_hash, event_index)` and inserted with `on_conflict do nothing`.
- `offers` and `trades` are synced from canonical contract reads, not from event payloads.
- `indexer_state` stores the last processed ledger and last error.
- `GET/POST /api/indexer/run` requires `Authorization: Bearer $CRON_SECRET`, takes a Postgres advisory lock and
  returns `202 { skipped: true }` when another run holds it.
- `/api/trades/[id]` merges the DB row with a live `quote()` call. If RPC fails, it returns `quote: null` and
  `meta.rpcError: true` instead of stale math.
- `/api/verify` and the `/verify` page re-read every transaction hash and wasm hash from RPC.

## Security boundaries

- No signing secret exists on the server. Demo keys live only in local `.env.local` for setup scripts.
- `DATABASE_URL`, `CRON_SECRET` and `INDEXER_SOURCE` are server-only. Browser code only sees public addresses.
- Every value-moving call goes through one pipeline (`dashboard/lib/chain/tx.ts`): simulate, wallet sign, submit,
  poll, typed error mapping.
- CSP, `X-Content-Type-Options`, `Referrer-Policy` and `Permissions-Policy` are set in `dashboard/next.config.js`.

## Live addresses

See `deployments/testnet.json` and `README.md`. `dashboard/lib/chain/public-config.ts` mirrors the public IDs for
browser actions; a Vitest test checks it matches the manifest.
