# 06 · Backend: indexer, database and API

**Status:** ✅ frozen · **Owner:** backend · **Depends on:** `01 §2`, `03 §10` (events)

The backend is a **read-only observer of the chain** plus a derived read model. It holds no key that can move funds and
it is never the source of truth. Everything it returns carries a ledger reference so the UI can be honest about
freshness.

```
dashboard/
├── app/api/{book,trades,nav,stats,verify,health,indexer}/route.ts
├── lib/chain/{rpc.ts,decode.ts,reads.ts,submit.ts}
├── lib/db/{index.ts,schema.ts,queries.ts}
├── db/migrations/*.sql
└── scripts/{indexer.ts,verify.ts,seed-demo.ts}
```

---

## 1. Responsibilities

| Component | Does | Does not |
| --- | --- | --- |
| Indexer | Polls `getEvents`, decodes, upserts events, syncs canonical offer/trade state, records NAV points, persists cursor | Sign, write to chain, invent state |
| API | Serves paginated read models + live on-chain quotes; validates queries with zod; caches | Mutate business state |
| Verify | Re-reads every evidence tx and contract wasm hash from RPC | Trust a cached "verified" badge |
| Health | Reports DB latency, RPC head ledger, indexer lag | Hide failures |

---

## 2. Data flow

```
Soroban RPC getEvents ──▶ decode ──▶ events (PK tx_hash+index, idempotent)
                                   ├─▶ offers:  sync get_offer(id)  (canonical read)
                                   ├─▶ trades:  sync get_trade(id)  (canonical read)
                                   └─▶ nav_prices (price_set payload)
indexer_state: last_ledger + cursor (single row, updated in the same transaction)
```

**Canonical-state rule:** events are used as *triggers and history*, never as the only source for a row. After
processing a batch, the indexer reads the affected offer/trade ids from the contract (`get_offer`/`get_trade` via
simulation) and upserts the row. This keeps the DB consistent with the contract even if an event payload changes or an
event is missed.

**Backfill/reconcile:** `stats()` and `next_ids()` give counts and the highest ids. If `max(trade_id)` in the DB is lower,
the indexer syncs the gap explicitly. Run reconcile every 10 minutes and after every deploy.

---

## 3. Database

Postgres 16. Drizzle ORM for types/migrations; raw SQL is acceptable for indexes.

### 3.1 DDL

```sql
-- 001_init.sql
create table if not exists contracts (
  id              text primary key,               -- C... address
  alias           text not null,                  -- apstar_desk | apstar_oracle | TBILL | TUSDC
  network         text not null default 'testnet',
  wasm_hash       text,
  deploy_tx       text,
  deployed_ledger integer,
  deployed_at     timestamptz,
  created_at      timestamptz not null default now()
);

create table if not exists offers (
  offer_id            bigint primary key,
  maker               text not null,
  cash_token          text not null,
  collateral_token    text not null,
  principal_max       numeric(38,0) not null,
  principal_remaining numeric(38,0) not null,
  min_fill            numeric(38,0) not null default 0,
  rate_bps            integer not null,
  haircut_bps         integer not null,
  term_secs           bigint not null,
  expiry_ts           bigint not null,
  posted_ts           bigint not null,
  status              text not null check (status in ('Open','Cancelled','Filled')),
  posted_tx           text not null,
  last_ledger         integer not null,
  updated_at          timestamptz not null default now()
);
create index if not exists offers_open_idx on offers (status, rate_bps, expiry_ts);
create index if not exists offers_maker_idx on offers (maker);

create table if not exists trades (
  trade_id           bigint primary key,
  offer_id           bigint not null references offers(offer_id),
  lender             text not null,
  borrower           text not null,
  cash_token         text not null,
  collateral_token   text not null,
  principal          numeric(38,0) not null,
  collateral_amount  numeric(38,0) not null,
  rate_bps           integer not null,
  haircut_bps        integer not null,
  maintenance_bps    integer not null,
  nav_open           numeric(38,0) not null,
  nav_decimals       integer not null,
  cash_decimals      integer not null,
  collateral_decimals integer not null,
  open_ts            bigint not null,
  last_accrual_ts    bigint not null,
  maturity_ts        bigint not null,
  status             text not null check (status in ('Open','MarginCalled','Closed','Defaulted')),
  margin_deadline_ts bigint not null default 0,
  interest_paid      numeric(38,0) not null default 0,
  fee_paid           numeric(38,0) not null default 0,
  holds              jsonb not null default '[]'::jsonb,
  closed_ts          bigint not null default 0,
  opened_tx          text,
  last_tx            text,
  last_ledger        integer not null,
  updated_at         timestamptz not null default now()
);
create index if not exists trades_party_idx on trades (borrower, lender, status);
create index if not exists trades_status_idx on trades (status, maturity_ts);

create table if not exists events (
  tx_hash      text not null,
  event_index  integer not null,
  ledger       integer not null,
  ts           bigint not null,
  contract_id  text not null,
  kind         text not null,                    -- offer_posted, trade_opened, ...
  offer_id     bigint,
  trade_id     bigint,
  payload      jsonb not null,
  created_at   timestamptz not null default now(),
  primary key (tx_hash, event_index)
);
create index if not exists events_trade_idx on events (trade_id, ledger);
create index if not exists events_ledger_idx on events (ledger);

create table if not exists nav_prices (
  id           bigserial primary key,
  asset        text not null,                    -- 'TBILL' or SAC address
  price        numeric(38,0) not null,
  nav_decimals integer not null,
  ts           bigint not null,
  source       text not null default 'demo',
  tx_hash      text not null,
  ledger       integer not null,
  created_at   timestamptz not null default now(),
  unique (asset, ts)
);

create table if not exists indexer_state (
  id          smallint primary key default 1 check (id = 1),
  last_ledger integer not null,
  cursor      text,
  last_run_at timestamptz not null default now(),
  last_error  text
);

create table if not exists evidence (
  key          text primary key,
  tx_hash      text not null,
  description  text not null,
  category     text not null,                    -- setup | offer | open | margin | close | default | hold
  ledger       integer,
  checked_at   timestamptz,
  check_status text not null default 'unchecked',-- unchecked | success | failed
  check_detail text
);

create table if not exists parties (
  address text primary key,
  label   text not null,
  role    text not null check (role in ('issuer','lender','borrower','fee_recipient','deployer','desk')),
  notes   text,
  created_at timestamptz not null default now()
);
```

### 3.2 Drizzle schema (excerpt)

```ts
// dashboard/lib/db/schema.ts
import { pgTable, bigint, integer, text, numeric, jsonb, timestamp, primaryKey, index } from "drizzle-orm/pg-core";

export const trades = pgTable("trades", {
  tradeId: bigint("trade_id", { mode: "bigint" }).primaryKey(),
  offerId: bigint("offer_id", { mode: "bigint" }).notNull(),
  lender: text("lender").notNull(),
  borrower: text("borrower").notNull(),
  cashToken: text("cash_token").notNull(),
  collateralToken: text("collateral_token").notNull(),
  principal: numeric("principal", { precision: 38, scale: 0 }).notNull(),
  collateralAmount: numeric("collateral_amount", { precision: 38, scale: 0 }).notNull(),
  rateBps: integer("rate_bps").notNull(),
  status: text("status").notNull(),
  holds: jsonb("holds").$type<HoldRow[]>().notNull().default([]),
  maturityTs: bigint("maturity_ts", { mode: "bigint" }).notNull(),
  lastLedger: integer("last_ledger").notNull(),
});
```

**Amount mapping:** every `numeric(38,0)` is read as a **string**, never `Number`. The API passes strings through.
Formatting to human decimals happens in `packages/shared/format.ts`.

---

## 4. Indexer

### 4.1 Algorithm

```
runIndexer():
  state = load indexer_state (or init last_ledger = INDEXER_START_LEDGER-1, cursor = null)
  loop up to MAX_PAGES (10) per invocation:
    res = rpc.getEvents({
      startLedger: state.cursor ? undefined : state.last_ledger + 1,
      cursor: state.cursor ?? undefined,
      filters: [{ type: "contract", contractIds: [DESK_ID, ORACLE_ID] }],
      limit: 100,
    })
    if res.events is empty: break
    for each event:
      kind = decodeTopicName(event.topic[1])
      native = scValToNative(event.value)
      if events insert (tx_hash,index) on conflict do nothing returns row:
        record affected offer_id / trade_id / nav point
    syncAffectedOffersAndTrades()       // canonical reads, batched, max 50 per run
    state.last_ledger = max(event.ledger)
    state.cursor = res.cursor
    persist events + state in ONE transaction
    if res.events.length < 100: break
  update last_run_at
```

Rules:

- **Idempotent:** `events` PK is `(tx_hash, event_index)`; reducers are upserts; re-running is safe.
- **Cursor-first:** if the RPC supports a cursor for the filter, use it; `last_ledger` is the fallback and the recovery
  point.
- **Gap detection:** on startup, compare `indexer_state.last_ledger` with `getLatestLedger()`; if the gap exceeds the
  RPC's event retention, log a warning and trigger a full backfill from `INDEXER_START_LEDGER`.
- **One transaction per batch** so the cursor never advances past unpersisted events.
- **Bounded work:** at most 10 RPC pages and 50 canonical reads per invocation; the scheduled cron runs daily on
  Vercel Hobby and the browser calls `POST /api/indexer/sync` (2 pages, rate-limited) after a wallet action.
- **No signing:** canonical reads use `simulateTransaction` with a public-only source account (`INDEXER_SOURCE`) and a
  dummy fee. Simulation needs the account to exist; fund it once with 1 XLM.
- **Errors** are caught per page, written to `indexer_state.last_error`, and surfaced in `/api/health`.

### 4.2 Decoding

```ts
import { scValToNative, xdr } from "@stellar/stellar-sdk";

function decodeTopicName(topic: xdr.ScVal): string {
  const v = scValToNative(topic);
  return typeof v === "string" ? v : String(v);
}

function decodeEvent(e: rpc.Api.EventResponse, index: number) {
  return {
    txHash: e.txHash,
    eventId: e.id,                                // unique; use as a secondary key
    index,                                        // 0-based position within its transaction
    ledger: e.ledger,
    ts: e.ledgerClosedAt ? Math.floor(new Date(e.ledgerClosedAt).getTime() / 1000) : 0,
    contractId: e.contractId ?? "",
    kind: decodeTopicName(e.topic[1]),
    data: scValToNative(e.value) as Record<string, unknown>,
  };
}
```

- Validate every decoded payload with a zod schema from `packages/shared/events.ts`; on mismatch, store the raw payload
  and log — never crash the batch.
- `symbol`-heavy payloads (e.g. `asset` in `price_set`) arrive as strings.
- Big integers arrive as `bigint`; convert with `.toString()` before writing.

### 4.3 Canonical read helper

```ts
// lib/chain/reads.ts
export async function readTrade(tradeId: bigint): Promise<TradeRow | null> {
  const call = new Contract(DESK_ID).call("get_trade", nativeToScVal(tradeId, { type: "u64" }));
  const tx = new TransactionBuilder(sourceAccount, { fee: "100", networkPassphrase })
    .addOperation(call).setTimeout(30).build();
  const sim = await server.simulateTransaction(tx);
  if (Api.isSimulationError(sim)) return null;
  const value = scValToNative(sim.result!.retval);   // object with snake_case keys
  return value ? mapTrade(value, tradeId) : null;
}
```

`quote()` is **not** stored; it is computed live in the API for the trade detail route (see §5.3).

### 4.4 Cron and auth

| Trigger | Schedule | Auth |
| --- | --- | --- |
| Vercel Cron `GET /api/indexer/run` (configured in `dashboard/vercel.json`) | daily on Hobby (`0 0 * * *`); `* * * * *` on Pro | Vercel sends `Authorization: Bearer $CRON_SECRET` |
| Browser sync `POST /api/indexer/sync` | after a confirmed wallet action | rate-limited per IP + advisory lock |
| GitHub Actions fallback | every 10 minutes | `curl -H "Authorization: Bearer ${{ secrets.CRON_SECRET }}"` |
| Manual | as needed | same |

`POST` and `GET` are both accepted, but must check the bearer token with a constant-time compare and rate-limit to 6
requests/minute. Unauthorized → `401`; already running → `202` with `{ skipped: true }` (in-process lock or a
`pg_advisory_lock`).

---

## 5. API

Base: `/api`. All responses JSON. Amounts are strings. Timestamps are Unix seconds (numbers) plus ISO strings where
useful. **Never** return raw XDR unless explicitly marked.

### 5.1 Conventions

| Topic | Rule |
| --- | --- |
| Validation | zod for query/body; unknown params rejected with `400` |
| Errors | `{ "error": { "code": "BAD_REQUEST", "message": "...", "details": {...} } }` |
| Pagination | `limit` (default 20, max 100), `cursor` = last id; responses include `nextCursor` |
| Caching | `book`: `s-maxage=10, stale-while-revalidate=60`; `trades`: `s-maxage=10`; `nav`: `s-maxage=15`; `verify`: `s-maxage=60` |
| Rate limit | 60 req/min/IP for reads, 6/min for `/api/indexer/run`; `429` + `Retry-After` |
| Freshness | every list response has `meta.ledger`, `meta.indexedAt`, `meta.stale` |
| Chain reads | trade detail and any action preflight use live `quote()`, not DB math |

### 5.2 `GET /api/book`

Query: `collateral` (SAC or code), `cash`, `sort` (`rate_asc|rate_desc|size_desc|expiry_asc`), `limit`, `cursor`.

```json
{
  "data": [
    {
      "offerId": "1",
      "maker": "GAB...",
      "makerLabel": "Demo lender",
      "cash": { "token": "C...", "code": "TUSDC", "decimals": 7 },
      "collateral": { "token": "C...", "code": "TBILL", "decimals": 7 },
      "principalMax": "1000000000000",
      "principalRemaining": "1000000000000",
      "minFill": "10000000000",
      "rateBps": 525,
      "haircutBps": 200,
      "termSecs": 604800,
      "expiryTs": 1767225600,
      "status": "Open",
      "nav": { "price": "100000000000000", "decimals": 14, "timestamp": 1767000000, "ageSecs": 42, "stale": false },
      "example": { "principal": "1000000000000", "collateralRequired": "1020000000000" }
    }
  ],
  "meta": { "ledger": 1234567, "indexedAt": "2026-12-26T10:00:00Z", "stale": false, "nextCursor": null }
}
```

`example` is computed with **integer math** in `packages/shared` from the same formula as the contract (doc 02 §5.2), and
labelled "estimate — the contract recomputes at open". The authoritative value still comes from simulation.

### 5.3 `GET /api/trades/[id]`

Returns the DB row, the live `quote()` (full `Quote` from doc 03 §9.1), and the event timeline:

```json
{
  "data": {
    "trade": { "tradeId": "1", "status": "Open", "...": "..." },
    "quote": {
      "accruedInterest": "145833333",
      "fee": "14583333",
      "debt": "1000145833333",
      "collateralValue": "989400000000",
      "ratioBps": 9892,
      "requiredValue": "1010147291667",
      "topUpNeeded": "21388960482",
      "nav": { "price": "97000000000000", "timestamp": 1767000600, "ageSecs": 12, "stale": false },
      "canClose": true, "canMarginCall": true, "canTopUp": true, "canClaimDefault": false, "canRoll": false
    },
    "events": [
      { "txHash": "<TX_HASH>", "ledger": 1234567, "kind": "trade_opened", "ts": 1767000000, "payload": { "principal": "1000000000000" } }
    ]
  },
  "meta": { "ledger": 1234567, "stale": false }
}
```

If the live quote fails (RPC down), return the DB row with `quote: null` and `meta.rpcError: true`; the UI disables
actions.

### 5.4 `GET /api/trades`

Query: `party` (G/C address), `status` (`Open,MarginCalled,Closed,Defaulted`), `role` (`lender|borrower`), `limit`,
`cursor`. Sorted by `open_ts desc`. Returns rows without live quotes (the list shows accrued interest as "as of ledger").

### 5.5 `GET /api/nav`

Query: `asset` (optional), `limit` (history points, default 50).

```json
{
  "data": [
    { "asset": "TBILL", "price": "97000000000000", "decimals": 14, "timestamp": 1767000600, "ageSecs": 12, "stale": false, "source": "manual" }
  ],
  "history": [ { "asset": "TBILL", "price": "100000000000000", "timestamp": 1766990000 } ],
  "production": { "provider": "RedStone", "feeds": [{ "symbol": "USDY", "price": null, "timestamp": null, "available": false }] },
  "meta": { "ledger": 1234567 }
}
```

The `production` block is populated server-side by reading a real mainnet SEP-40 feed when `REDSTONE_MAINNET_FEED` is
configured; if the read fails it returns `available: false` and the UI shows "mainnet feed unavailable" (never a fake
number).

### 5.6 `GET /api/stats`

`{ data: { offersOpen, tradesOpen, principalOpen, collateralOpen, volumeTotal, interestPaid, avgRateBps, feesPaid, nav }, meta }`.
Aggregates come from SQL (`sum` over numeric strings cast in SQL) and are cached 15 s.

### 5.7 `GET /api/verify`

```json
{
  "data": {
    "network": "testnet",
    "checkedAt": "2026-12-29T15:00:00Z",
    "contracts": [
      { "alias": "apstar_desk", "id": "<DESK_ID>", "wasmHash": "<WASM_HASH>", "matches": true },
      { "alias": "apstar_oracle", "id": "<ORACLE_ID>", "wasmHash": "<WASM_HASH>", "matches": true }
    ],
    "evidence": [
      { "key": "open_atomic_dvp", "txHash": "<TX_HASH>", "ledger": 1234567, "status": "SUCCESS", "ok": true }
    ],
    "summary": { "total": 14, "ok": 14, "failed": 0 }
  }
}
```

Implementation:

1. Read `evidence/evidence.json` (server file or DB copy written at deploy time).
2. For each tx: `server.getTransaction(hash)`; require `status === "SUCCESS"`; optionally assert the expected event kinds
   appear in `resultMetaXdr`.
3. For each contract: read the instance entry and compare the executable's wasm hash with the recorded one. If the SDK
   method is unavailable, use `getLedgerEntries` with the contract instance key and parse `executable.wasmHash`.
4. Update the `evidence` table with `checked_at`/`check_status` (best effort).
5. Return the summary; the UI renders green/red per row and a "re-check" button.

**Never** return `ok: true` for an unchecked or unparsable hash. Unknown = red.

### 5.8 `GET /api/health`

`{ ok, db: {ok, latencyMs, error?}, rpc: {ok, ledger, latencyMs}, indexer: {lastLedger, lagLedgers, lastRunAt, lastError, fresh}, version, source }`
Returns `200` when the DB and RPC are up and the indexer has no `lastError`. Indexer freshness
(`lagLedgers <= 100`) is reported as `indexer.fresh` and does not change the status, because the Vercel Hobby
cron runs daily. Returns `503` if the DB or RPC is down. Used by the UI banner and uptime checks.

### 5.9 `POST /api/indexer/run`

Bearer-protected. Body `{ "maxPages": 10 }`. Returns `{ processed, newEvents, affectedTrades, affectedOffers, lastLedger }`
or `202 { skipped: true }`.

---

## 6. Freshness and caching

- Server components fetch through the API or directly via `lib/db/queries.ts`; they never fetch their own API over HTTP.
- Client mutations invalidate React Query keys (`book`, `trades`, `trade:<id>`, `stats`) and refetch after confirmation.
- `meta.stale = (now - meta.indexedAt) > 300` or indexer lag > 60 ledgers.
- The trade page always performs its own live `quote()` read; it is not cached.

---

## 7. Security

| Risk | Control |
| --- | --- |
| SQL injection | Drizzle parameterisation only; no string-concatenated SQL |
| DoS on API | Rate limiting, `limit ≤ 100`, no unbounded date ranges |
| Indexer abuse | Bearer secret, constant-time compare, advisory lock |
| Secret leakage | `DATABASE_URL`/`CRON_SECRET` server-only; no `NEXT_PUBLIC_` prefix; CI secret scan |
| Poisoned evidence | Verify re-reads chain; DB status is informational only |
| XSS via labels | Labels are static config or admin-entered; render as text, never `dangerouslySetInnerHTML` |
| SSRF | Only fixed RPC/Horizon/feed endpoints from env; no user-supplied URLs |
| PII | None: only public addresses; no emails, no auth accounts in the hackathon build |

---

## 8. Tests

**Vitest (unit)**
- Event decoder: each fixture event → kind + typed payload (golden files from the e2e run).
- Reducers: idempotency (`apply twice = once`), status monotonicity, hold rows.
- Amount formatting: 7/14 decimals, ceil/floor cases from doc 02 §5.9.
- API validation: bad query → 400; limit clamp; cursor parsing.
- Verify: fake evidence with a failed tx → `ok: false`.

**Integration (test DB)**
- Run indexer over a recorded event fixture → expected `offers`/`trades`/`nav_prices` rows.
- Re-run → no duplicates, cursor unchanged or advanced only past processed events.
- Reconcile with a deleted row → restored.

**Playwright smoke** — see doc 09.

---

## 9. Ops

| Task | Command |
| --- | --- |
| Generate migration | `pnpm --filter @apstar/web db:generate` |
| Apply migrations | `pnpm db:migrate` |
| Run indexer locally (loop) | re-run `pnpm indexer:once` (each tick is bounded) |
| One indexer tick | `pnpm indexer:once` |
| Verify evidence CLI | `pnpm verify` (runs `scripts/verify-evidence.ts`) |
| Inspect cursor | `psql $DATABASE_URL -c "select * from indexer_state"` |
| Reset read model | truncate tables, set `last_ledger = INDEXER_START_LEDGER-1`, run indexer |

**Backfill procedure:** set `INDEXER_START_LEDGER` to the desk deployment ledger, truncate `events/offers/trades/nav_prices`,
reset `indexer_state`, run the indexer until `lagLedgers == 0`. This is the same procedure used by the verify page's
"rebuild" note.
