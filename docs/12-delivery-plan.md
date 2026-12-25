# 12 · Delivery plan (Dec 25 → Dec 29, 2026)

**Status:** ✅ frozen · **Owner:** delivery lead · **Deadline:** 2026-12-29 **20:00 UTC** · **Submit:** 17:00 UTC

Roughly **47 team-hours** (about 90 person-hours with two builders) across 3.5 build days. The plan protects the 30-point "working product" criterion: a
complete, verifiable repo lifecycle exists before any polish or stretch feature. Every epic has an acceptance gate; if a
gate fails at a checkpoint, the cut list is applied immediately, not renegotiated.

Assumed team: **2 builders** (contracts/backend, frontend/demo) or **1 builder + 1 AI agent** with a human doing demo and
submission. A solo builder should follow the *Solo mode* column and cut all P2 work.

---

## 1. Calendar

| Day | Date | Theme | Hours | Gate |
| --- | --- | --- | --- | --- |
| D0 | Thu Dec 25 | Docs, toolchain, accounts, scaffolding | 3–4 | `cargo test` runs on a hello contract; app builds |
| D1 | Fri Dec 26 | Contracts core + assets + scaffold | 11 | Offer + atomic open pass tests; testnet deploy succeeds |
| D2 | Sat Dec 27 | Lifecycle, tests, indexer, API | 12 | Full lifecycle green in unit tests; e2e v1 on testnet |
| D3 | Sun Dec 28 | Web app screens, issuer, verify, docs, CI | 12 | Live app can open/close a repo with a wallet |
| D4 | Mon Dec 29 | Freeze, fresh deploy, evidence, video, submit | 9 | BUIDL submitted by 17:00 |

**Freeze points:** contracts API freeze **end of D2**; UI copy/copy freeze **D3 20:00**; code freeze **D4 08:00**.

---

## 2. Epics and gates

### EP-01 · Foundations (D0, 3 h)

| Task | AP | Acceptance |
| --- | --- | --- |
| Cargo workspace, rust-toolchain, fmt/clippy config | AP-001 | `cargo test --workspace` runs; clippy clean |
| pnpm workspace, Next 16 app, Tailwind 4, base layout | AP-002 | `pnpm build` succeeds |
| CI skeleton (contracts, web, guardrails) | AP-003 | Workflow runs green on the scaffold |
| Env + deployment schema + `.env.example` | AP-004 | App fails fast with a helpful error on missing env |
| Shared package: amounts, math, errors, schemas | AP-005 | Golden values from doc 02 §5.9 match exactly |

**Gate:** a commit can build, test and lint end to end.

### EP-02 · Identities and assets (D1 morning, 3 h)

| Task | AP | Acceptance |
| --- | --- | --- |
| Generate/fund roles; write `deployments/testnet.json` | AP-006 | Balances and public keys recorded |
| Issuer flags + trustlines + authorization | AP-007 | Horizon shows flags = 11; `authorized(borrower) == true` |
| Deploy SACs; mint demo balances | AP-008 | Balances match doc 05 §7 |
| Asset verification + manifest validation | AP-009 | Re-runnable, idempotent, fails loudly |

**Gate:** `scripts/issue-assets.ts` runs twice with the same result.

### EP-03 · Oracle (D1, 3 h)

| Task | AP | Acceptance |
| --- | --- | --- |
| `apstar_oracle` implementation | AP-010 | SEP-40 ABI; all functions |
| Oracle tests (12) | AP-011 | Pass locally and CI; includes pruning and staleness inputs |
| Deploy + publish NAV | AP-012 | `lastprice` returns 1.0000 with a timestamp |

**Gate:** desk can read the oracle interface in a unit test.

### EP-04 · Desk core (D1, 7 h)

| Task | AP | Acceptance |
| --- | --- | --- |
| Types, storage keys, errors, TTL helpers | AP-015 | Compiles; `version()` works |
| Math module (`mul_div`, collateral, interest, ratio, split) | AP-016 | Golden values from doc 02 §5.9 match exactly |
| Constructor + registries + pause | AP-017 | Admin tests pass |
| `post_offer` / `cancel_offer` + escrow ledger | AP-018 | Escrow accounting matches token balance |
| `open` atomic DvP + authorization checks | AP-019 | Both legs in one invocation; stale/unauthorized paths fail |

**Gate (end of D1):** a testnet transaction opens a repo against a posted offer, and the explorer shows both transfers.

### EP-05 · Lifecycle (D2 morning, 6 h)

| Task | AP | Acceptance |
| --- | --- | --- |
| `close` with accrual + fee + hold | AP-021 | Golden interest; hold when deauthorized |
| `margin_call` / `top_up` | AP-022 | Threshold math; deadlines; partial top-up |
| `roll` (dual auth) | AP-023 | Interest settled; rate/maturity updated; unhealthy rejected |
| `claim_default` + two-leg holds + `release_hold` | AP-024 | Excess/shortfall correct; release paths |
| `quote`, lists, stats, reconcile | AP-025 | UI can render everything from views |

**Gate:** the worked scenario in doc 02 §14 passes as one integration test.

### EP-06 · Contract hardening (D2, 4 h)

| Task | AP | Acceptance |
| --- | --- | --- |
| Complete P0/P1 test matrix | AP-027 | ≥ 30 tests; every error code triggered |
| Property tests (escrow, conservation, monotonic) | AP-028 | 128 cases pass; fixed seed |
| Auth assertions (`env.auths()`) | AP-029 | Each mutation asserts its authorizer |
| TTL and storage-size checks | AP-030 | Trade survives maturity + hold timeout |
| Clippy `-D warnings`, no `unwrap` audit | AP-031 | Clean |

**Gate (API freeze):** no public interface changes after D2 22:00 without a written note in this file.

### EP-07 · Backend (D2, 6 h + D3 2 h)

| Task | AP | Acceptance |
| --- | --- | --- |
| Drizzle schema + migrations | AP-033 | `migrate` works on an empty DB |
| Event decoder + indexer worker | AP-034 | Fixture events produce expected rows |
| Cron endpoint + lock + auth | AP-035 | 401 without secret; idempotent |
| API routes (`book`, `trades`, `trade`, `nav`, `stats`) | AP-036 | zod-validated; string amounts; cache headers |
| Verify endpoint + wasm hash check | AP-037 | Failed evidence surfaces red |
| Health endpoint | AP-038 | Reports DB, RPC and lag |

**Gate (end of D2):** `/api/book` returns the offer posted in the e2e run.

### EP-08 · Web foundation (D3 morning, 3 h)

| Task | AP | Acceptance |
| --- | --- | --- |
| Design tokens, primitives, app shell | AP-040 | Matches doc 08; responsive; focus states |
| Wallet provider + connect/disconnect + network guard | AP-041 | Connect works in Chrome; wrong-network banner |
| Transaction pipeline (simulate → sign → submit → poll) | AP-042 | A testnet `post_offer` succeeds from the UI |

**Gate:** the app can post an offer end-to-end with a wallet.

### EP-09 · Core screens (D3, 6 h)

| Task | AP | Acceptance |
| --- | --- | --- |
| Desk (book, filters, post offer, open dialog) | AP-044 | Offer + open work; numbers match the contract |
| Blotter + trade detail (gauge, timeline, actions) | AP-045 | Close/top-up/margin/claim gated by quote |
| Error/stale/empty/loading states | AP-046 | All states in doc 07 §9 exist |
| Mobile layout | AP-047 | 390×844 usable, no horizontal scroll |

**Gate:** a complete repo lifecycle can be driven from the UI.

### EP-10 · Trust surfaces (D3, 4 h)

| Task | AP | Acceptance |
| --- | --- | --- |
| Issuer console | AP-049 | Authorize/deauthorize + NAV publish from wallet |
| Transparency page | AP-050 | Demo history + real feed or honest "unavailable" |
| Verify page | AP-051 | Green evidence, wasm hashes, reproduce commands |
| Landing page | AP-052 | Copy deck; live stats; responsive |

**Gate:** a stranger can verify the claims without a wallet.

### EP-11 · Deploy, evidence, docs (D3 evening → D4 morning, 5 h)

| Task | AP | Acceptance |
| --- | --- | --- |
| `run-demo.sh` full lifecycle + evidence | AP-054 | All assertions pass; evidence appended |
| Vercel deploy + cron + env | AP-055 | `/api/health` and `/api/verify` green |
| README, ARCHITECTURE, SECURITY, limitations | AP-056 | Rubric mapping + 3-command run + IDs |
| Screenshots | AP-057 | Nine images in `evidence/screens/` |
| CI green on the submitted commit | AP-058 | Badge green |

**Gate:** `pnpm verify` passes from a clean clone against the live deployment.

### EP-12 · Demo and submission (D4, 6 h)

| Task | AP | Acceptance |
| --- | --- | --- |
| Freeze + fresh deployment | AP-060 | New IDs in manifest, README, app |
| Final QA script | AP-061 | All 18 checks pass |
| Record + edit video | AP-062 | ≤ 4:00, numbers match chain |
| BUIDL submission | AP-063 | Submitted with confirmation |
| Post-submission lock | AP-064 | No changes after submit |

---

## 3. Hour-by-hour (2-builder plan)

### D0 · Thu Dec 25 (4 h)

| Time | Builder A (contracts) | Builder B (web/backend) |
| --- | --- | --- |
| 18:00 | Workspace, toolchain, CI skeleton (AP-001) | Next app, Tailwind 4, design tokens (AP-002/040) |
| 19:00 | Asset scripts scaffold (AP-006/007) | DB schema + env validation (AP-004/033) |
| 20:00 | Oracle contract skeleton (AP-010) | Wallet provider spike (AP-041) |
| 21:00 | Generate/fund accounts; flags + trustlines | Transaction pipeline spike (AP-042) |

**Checkpoint:** both spiked paths work; no architectural surprises.

### D1 · Fri Dec 26 (11 h)

| Block | Builder A | Builder B |
| --- | --- | --- |
| 09–11 | Desk types/math/storage (AP-015/016) | Oracle tests + deploy (AP-011/012) |
| 11–13 | Constructor + registries + offers (AP-017/018) | Bindings generation + config package (AP-020) |
| 14–17 | `open` + auth + stale NAV (AP-019) | Indexer skeleton + decoder (AP-034) |
| 17–19 | Desk tests: offers + open (AP-027 partial) | API routes: book/trades (AP-036) |
| 20–22 | Deploy contracts + first testnet open (AP-012/019) | DB + indexer against the deployment (AP-033/034) |

**Gate D1:** atomic open visible on testnet.

### D2 · Sat Dec 27 (12 h)

| Block | Builder A | Builder B |
| --- | --- | --- |
| 09–12 | Close + holds (AP-021) | API trade detail + quote integration (AP-036) |
| 12–15 | Margin/top-up/roll (AP-022/023) | Verify endpoint (AP-037) + health (AP-038) |
| 15–18 | Default + release + views (AP-024/025) | e2e script v1 (AP-054 partial) |
| 18–21 | Test matrix completion + property tests (AP-027/028) | Indexer cron + reconcile (AP-035) |
| 21–22 | Clippy/hardening + API freeze (AP-031) | Backend done; support contracts |

**Gate D2:** full lifecycle green in tests; e2e v1 produces evidence.

### D3 · Sun Dec 28 (12 h)

| Block | Builder A | Builder B |
| --- | --- | --- |
| 09–12 | Desk page + post/open dialogs (AP-044) | Design pass on shell + landing (AP-040/052) |
| 12–15 | Blotter + trade detail + actions (AP-045) | Issuer console (AP-049) |
| 15–18 | Transaction polish + states (AP-046/047) | Transparency + verify pages (AP-050/051) |
| 18–20 | Fresh deploy + evidence (AP-054) | README/docs/screenshots (AP-056/057) |
| 20–22 | Cross-QA + fix defects (AP-061 partial) | Vercel deploy + cron (AP-055) |

**Gate D3:** live app drives a full lifecycle; verify page green.

### D4 · Mon Dec 29 (9 h)

| Time | Work |
| --- | --- |
| 08:00 | **Code freeze** (AP-060) |
| 08:30 | Fresh in-window deployment + manifest update |
| 09:30 | e2e + evidence + `pnpm verify` + redeploy web |
| 10:30 | Final QA (AP-061) + screenshots |
| 11:30 | Record video (AP-062) |
| 13:30 | BUIDL draft (AP-063) |
| 15:30 | **Submit** |
| 16:00 | Verify submission renders; capture confirmation |
| 17:00 | Buffer ends; lock deployment |

---

## 4. Solo mode (if one builder)

Cut in this order **before** starting:

1. Roll UI (keep contract + script) — EP-05 partial.
2. Transparency page (link to feeds in README) — EP-10 partial.
3. Issuer console UI (use scripts; keep a read-only panel) — EP-10 partial.
4. Blotter filters and charts — EP-09 partial.
5. Landing polish (use a single static hero + table).

Keep: contracts + tests, desk + open + trade detail + close/claim, verify page, evidence, video.

---

## 5. Cut list (ordered, applies to any team)

| Order | Cut | Impact | When |
| --- | --- | --- | --- |
| 1 | P2 features (judge-run script, passkey, W-address, transparency mainnet) | None on rubric | Any slip |
| 2 | Roll UI (keep contract + CLI script) | Loses a P1 differentiator | D2 20:00 |
| 3 | Issuer console actions (keep read-only + scripts) | Weakens compliance demo | D3 15:00 |
| 4 | Blotter "Needs action" intelligence | Minor | D3 18:00 |
| 5 | Charts and animations | Minor | D3 20:00 |
| 6 | Margin/top-up UI (keep contract + script) | Weakens lifecycle demo | D3 21:00 |
| 7 | Transparency page | Minor | D4 08:00 |

**Never cut:** atomic open, close, default close-out, NAV staleness, authorization checks, holds, 30 tests, evidence,
verify page, README, video, submission.

---

## 6. Checkpoint decision rules

| Checkpoint | If green | If amber | If red |
| --- | --- | --- | --- |
| D1 22:00 | Continue full plan | Drop P2, keep P1 | Stop UI work; all hands on contracts/open |
| D2 22:00 | Start UI | Freeze API, cut roll UI | Cut to desk + open + close + verify; script the rest |
| D3 14:00 | Full screens | Cut issuer/transparency UI | Minimal UI: desk, trade, verify; start video outline |
| D3 22:00 | Polish | Fix only demo-blocking bugs | Record a 2-minute video immediately; submit early |
| D4 11:00 | Record 4-min video | Record 2:30 video | Submit with what works; do not delay |

**Rule:** never spend more than 45 minutes on a single defect on D4. Work around it and document the limitation.

---

## 7. Risk register

| # | Risk | P | Impact | Mitigation | Trigger |
| --- | --- | --- | --- | --- | --- |
| R1 | Wallet kit integration friction (auth entries, network guards) | M | H | Spike on D0; pin 2.8.0; single-party flows use source-account auth; roll has a script fallback | Popup fails twice |
| R2 | Soroban auth-tree surprises (token transfer auth) | M | H | Test `env.auths()` from the first open test; use simulation early | Simulation auth error |
| R3 | Testnet RPC instability | M | M | Retries, timeout, fallback RPC list, cached reads; "network slow" UI state | 503 / timeouts |
| R4 | Friendbot rate limits | M | L | Fund accounts once on D0; reuse; keep 50 XLM buffer | Faucet 429 |
| R5 | Roll two-signer UX | H | M | Contract + script first; UI only if D3 green; document wallet requirement | Auth-entry rejection |
| R6 | Indexer lag during judging | M | M | Live quote on trade page; manual refresh; health banner | Lag > 60 ledgers |
| R7 | Evidence regeneration breaks after redeploy | M | H | Automate `publish-evidence`; freeze at 08:00 D4; keep archive | Manifest mismatch |
| R8 | Scope creep / polish rabbit holes | H | H | Design system fixed; cut list; timebox 45 min | Any unplanned feature |
| R9 | RedStone/Reflector address uncertainty | M | L | Demo oracle is primary; transparency optional; never hardcode unverified IDs | Feed call fails |
| R10 | Secret leakage | L | H | `.env.local` only; CI grep guard; no server keys | Guardrail fails |
| R11 | Judge cannot reproduce | M | H | `pnpm verify` + three-command run + optional judge script | README ambiguity |
| R12 | Demo-time browser/wallet failure | M | H | Pre-recorded fallback clips from the same deployment | Two failed attempts |
| R13 | Contract storage TTL expiry during long demo | L | M | TTL bumps on every mutation with hold buffer | Entry archived |
| R14 | Timezone confusion near deadline | L | H | All times UTC; target 17:00; calendar reminders | — |

Review the register at each checkpoint; update P/impact with evidence.

---

## 8. Definition of done by day

**D1:** a testnet tx opens a repo (both legs, one hash); oracle publishes NAV; `cargo test` has 15+ tests.

**D2:** every lifecycle function implemented and tested; e2e script runs the worked scenario; API returns the book;
contract API frozen.

**D3:** live app performs post/open/close/claim with a wallet; verify page green; docs drafted; CI green.

**D4:** fresh deployment, evidence verified, video uploaded, BUIDL submitted, confirmation captured.

---

## 9. Working agreements

- **Standup** at 09:00 and 18:00 UTC: what shipped, what is blocked, which checkpoint is at risk.
- **One branch per task**, PR-sized commits; no direct pushes to `main` after D2 (use a `release` branch if needed).
- **Demo path stays green:** at the end of every session, the deployed demo must still work.
- **Decisions are written:** any spec deviation goes into the relevant doc and the playbook card in the same commit.
- **No new scope** after D2 22:00. Ideas go to the roadmap section, not the code.

---

## 10. Post-hackathon roadmap (for the BUIDL and conversations)

| Window | Milestone |
| --- | --- |
| Week 1–2 | Audit scoping; fix findings; mainnet dry run on Futurenet |
| Month 1 | Mainnet pilot with one issuer partner; RedStone/Reflector feeds; legal review of repo documentation |
| Month 2–3 | White-label desk factory (per-issuer collateral registry); RFQ/off-chain matching; repo-rate benchmark API |
| Quarter 2 | EURC/EUTBL euro leg; CCTP treasury rebalancing; passkey smart accounts for institutional onboarding |
| Quarter 3 | DTCC-connected assets, custodian integrations, margin-lending variant |

The hackathon build is deliberately the smallest thing that proves the primitive. The roadmap is where the business
lives.
