# 13 · Security, threat model and compliance posture

**Status:** ✅ frozen · **Owner:** security lead · **Applies to:** contracts, backend, frontend, keys, deployment

This is a hackathon build: **unaudited, testnet only**. This document exists so the team knows exactly what is and is
not protected, and so judges and future auditors can see that the risks were considered rather than ignored.

> Nothing here is legal advice. The compliance section describes product positioning and on-chain mechanisms; a
> mainnet launch requires counsel, contracts and an audit.

---

## 1. Security objectives

| # | Objective | Mechanism |
| --- | --- | --- |
| O1 | Only the economically responsible party can move their funds | `require_auth` per action; auth matrix §3 |
| O2 | No partial delivery-versus-payment | Both legs in one invocation; revert on any failure |
| O3 | No admin path to user principal or collateral | No admin transfer/withdraw function exists |
| O4 | Stale or missing prices cannot create new risk | Fail-closed freshness checks at open/margin/roll/claim |
| O5 | Issuer restrictions are honoured, never bypassed | `authorized()` read from the token; holds instead of reverts |
| O6 | Every claim is verifiable | Evidence + `pnpm verify` + wasm hash check |
| O7 | No server-side signing keys | Wallet-signed user actions; read-only backend |
| O8 | Losses from bugs are bounded and visible | Caps, typed errors, invariants, tests, pause |

**Explicit non-goals (testnet):** resistance to a compromised issuer key, MEV minimization, privacy of amounts,
mainnet-grade key management, formal verification.

---

## 2. Assets and actors

### 2.1 Assets at risk

| Asset | Where | Loss scenario |
| --- | --- | --- |
| Escrowed lender cash | Desk contract | Bug lets someone withdraw without an offer/trade |
| Posted collateral | Desk contract | Bug releases collateral without repayment or valid close-out |
| Lender principal during a trade | Borrower | Borrower disappears (credit risk — expected, handled by close-out) |
| NAV integrity | Oracle | Admin publishes a wrong price to trigger a margin call or cheap close-out |
| Issuer authority | Issuer key | Deauthorization/clawback abused |
| Deployment keys | Local env | Repo/deployment compromise |
| Evidence integrity | Repo + chain | Fake claims in the submission |

### 2.2 Actors

| Actor | Trust level | Capabilities |
| --- | --- | --- |
| Borrower | Untrusted | Open, close, top up, co-sign roll |
| Lender | Untrusted | Post/cancel offers, margin call, claim default, co-sign roll |
| Issuer / transfer agent | Trusted for compliance, **not** for funds | Authorize/deauthorize, flags, mint (demo) |
| Desk admin | Trusted for configuration, **not** for funds | Register tokens, set params, pause, upgrade |
| Oracle admin (demo = issuer) | Trusted for prices | Publish NAV |
| Indexer/API | Untrusted by the UI | Serve read models (with ledger provenance) |
| Web app | Potentially compromised | Can propose transactions; cannot sign |
| Validators / RPC | Semi-trusted | Ordering, timestamps, availability |

---

## 3. Authorization matrix

Every state change, who must sign, and why. Tests assert this via `env.auths()` (C-25, C-43, C-49, C-53, C-62).

| Function | Authorizer(s) | Why | If missing |
| --- | --- | --- | --- |
| `__constructor` | none (deployment) | Deploying is the authorization | Cannot re-init |
| `set_cash_token` | admin | Risk parameter | Auth failure |
| `set_collateral` | admin | Risk parameter/oracle choice | Auth failure |
| `set_fee`, `set_params`, `set_paused`, `upgrade` | admin | Configuration | Auth failure |
| `post_offer` | maker/lender | Moves lender cash into escrow | Auth failure |
| `cancel_offer` | maker/lender | Returns their cash | Auth failure |
| `open` | borrower | Pledges borrower collateral; receives cash | Auth failure |
| `close` | borrower | Spends borrower cash; receives collateral | Auth failure |
| `margin_call` | lender | Starts the clock on a remedy | Auth failure |
| `top_up` | borrower | Pledges more borrower collateral | Auth failure |
| `roll` | **borrower + lender** | Extends both parties' exposure | Auth failure |
| `claim_default` | lender | Takes collateral per the agreed remedy | Auth failure |
| `release_hold` | **none** (permissionless) | Only delivers to the recorded beneficiary/fallback | Eligibility checks only |
| `set_price` (oracle) | oracle admin | Price integrity | Auth failure |
| `set_authorized` (SAC) | issuer (SAC admin) | Compliance | Auth failure |

**Design rule:** no function accepts an arbitrary `to` address for value movement. Destinations are derived from stored
trade state (lender, borrower, fee recipient, desk). This removes an entire class of "send funds to attacker" bugs.

---

## 4. Threat model

Likelihood/impact are for the hackathon deployment.

| # | Threat | L | I | Mitigation | Residual |
| --- | --- | --- | --- | --- | --- |
| T1 | Stolen borrower key opens a repo and walks away | M | M | Borrower only risks their own collateral; lender is protected by haircut; issuer can deauthorize (hold) | Credit loss to lender is bounded by haircut and NAV |
| T2 | Stolen lender key drains escrow | L | H | Cancel only refunds **to the maker** (stored address); no arbitrary transfer | Attacker can cancel to the victim's own address — no theft |
| T3 | Stolen issuer key deauthorizes everyone | L | H | Holds keep funds safe; documents that production needs issuer multisig | Deliveries freeze until re-auth/timeout |
| T4 | Oracle admin publishes a malicious NAV | M | H | Demo label; staleness/positivity checks; production uses RedStone/Reflector; move guard available | A compromised oracle can trigger margin calls; no theft without borrower inaction |
| T5 | Stale price used to under-value collateral | M | H | `max_nav_age_secs`, fail closed, future timestamps rejected | Weekend NAV is intentionally tolerated up to 36 h |
| T6 | Malicious collateral token reenters or lies | L | H | Admin-only registration; CEI ordering; status guards; transfers revert atomically; `try_authorized` never panics | Admin must diligence tokens; fail-open for non-SAC is documented |
| T7 | Reentrancy via token callbacks | L | M | No allowance callbacks; state written before external calls; no arbitrary calls; asset tokens are SACs in the demo | A custom token with hooks is out of scope |
| T8 | Rounding drains value | M | L | Documented rounding directions; dust floors; property tests | ≤ 1 base unit per operation |
| T9 | Integer overflow | L | H | `I256` mul-div, `MAX_AMOUNT` guard, checked arithmetic, extreme-value tests | None known |
| T10 | Double close/claim | M | H | Status guards; terminal states absorbing; tests | None |
| T11 | Front-running an open | M | L | Offers are public and partial-fillable; `min_fill`; expiry; private offers P2 | Liquidity race, not fund loss |
| T12 | Offer spam / storage griefing | L | L | Posting escrows real cash; cancel refunds; bounded lists; no iteration over users | Cost is capital, not free |
| T13 | Pause abused to trap users | L | M | Pause blocks only new risk; close/top-up/claim/release always work | Admin can stop new business |
| T14 | Upgrade to malicious wasm | L | H | Admin key; production guidance = multisig + timelock; documented | Trust in admin key (testnet) |
| T15 | TTL expiry strands a trade | L | M | TTL extended on every mutation to maturity + grace + hold + 30 d; test C-73 | Extreme dormancy |
| T16 | Indexer poisoning / fake rows | M | M | Canonical on-chain reads; provenance columns; verify page re-reads chain | UI trust of own DB is bounded |
| T17 | API abuse / DoS | M | L | Rate limits, bounded limits, cache, health checks | Vercel-level DDoS |
| T18 | Secret leakage via repo | L | H | `.env.local` only; CI grep; no server keys; rotation | Human error |
| T19 | Wallet phishing / malicious dapp | M | M | Users verify domain + contract ID in the dialog; no seed phrase input ever | User judgement |
| T20 | Evidence fabrication | L | H | Every hash re-read; wasm hash compared; timestamps in-window | Collusion with RPC (out of scope) |
| T21 | Dependency compromise | L | M | Exact pins, lockfiles, `pnpm audit`, minimal deps, V3-beta kit rejected | Upstream zero-day |
| T22 | Issuer clawback during a trade | L | M | Issuer's legal right; desk records events; hold path handles deauthorization | Position can be clawed back by issuer (inherent) |
| T23 | Ledger timestamp drift | M | L | 1-day minimum accrual dominates; grace/deadline in minutes/hours | Sub-second precision not used |
| T24 | XSS via labels/addresses | L | M | Text rendering only, no `dangerouslySetInnerHTML`; zod-validated strings | — |

---

## 5. Contract security design

### 5.1 Invariants

The normative list is `02 §11` (I1–I14). The most important for review:

- **I1 escrow coverage:** `balance(desk) ≥ Σ offer.principal_remaining`.
- **I6 collateral conservation:** at terminal state, collateral is split exactly between lender, borrower and holds.
- **I7 holds only on terminal trades, ≤ 2.**
- **I9 no risk-increasing action with a stale/missing price.**
- **I11 no admin path to funds.**
- **I13 TTL ≥ maturity + grace + hold timeout.**

### 5.2 Checks-effects-interactions

Even though Soroban has no native ETH-style reentrancy, a contract token can call back. All state transitions:

1. Validate and `require_auth`.
2. Write state (offer/trade/escrow).
3. Perform token transfers last.
4. Emit events.

If a transfer fails, the host reverts the whole invocation, restoring state. A malicious token that reenters finds
terminal status or zero remaining amounts.

### 5.3 Math safety

- All amount arithmetic via `mul_div_floor/ceil` on `I256`.
- `MAX_AMOUNT = 10^34` at entry (well below `i128::MAX ≈ 1.7×10^38`) so intermediate products stay within `I256`.
- No division by zero: price > 0 enforced; denominators are constants or positive amounts.
- Rounding directions favour solvency (doc 02 §15) and are tested at boundaries.
- Interest uses `u64` elapsed with `min_accrual`, capped by `MAX_TERM`; no negative elapsed (timestamp guard).

### 5.4 Oracle safety

- Registered per collateral by admin; arbitrary callers cannot swap the feed.
- `lastprice` must exist; `timestamp ≤ now`; `now - timestamp ≤ max_age`; `price > 0`.
- Fail closed for risk-increasing actions; close (repayment) never needs a price.
- Optional `max_move_bps` on the demo oracle for fat-finger protection (disabled for the shock demo).
- The desk never reads `prices()`/TWAP in v1; the interface is available for a P2 median/TWAP hardening.

### 5.5 Compliance safety

- `try_authorized` never panics; non-SAC tokens are treated as unrestricted (documented, admin diligence).
- Holds preserve funds and are releasable by anyone eligible; the fallback after timeout is the original owner.
- The desk never calls `clawback`, `set_authorized`, `mint`, or `set_admin`.

### 5.6 Admin powers and limits

| Power | Can | Cannot | Mitigation |
| --- | --- | --- | --- |
| Register tokens | Add/disable cash/collateral | Move funds | Admin key hygiene; events |
| Set params | Fees, grace, deadlines, age | Change existing trade terms | Bounded values; events |
| Pause | Block post/open | Block close/claim/release | Documented + tested |
| Upgrade | Replace code | Move funds directly (unless new code adds it) | Multisig/timelock pre-mainnet; audit |
| Oracle admin | Publish NAV | Move desk funds | Separate key in production; aggregator feeds |

---

## 6. Key management

| Key | Storage | Powers | Rotation | Compromise response |
| --- | --- | --- | --- | --- |
| Deployer/admin | `.env.local` + CLI keystore | Config, pause, upgrade | Deploy new desk or `set_admin` (P2) | Pause, transfer admin, redeploy |
| Issuer | `.env.local` + wallet | Flags, authorization, mint | New issuer account + new asset | Deauthorize compromised holders; new asset |
| Oracle admin | Demo = issuer | NAV | `set_admin` | Publish correct NAV; rotate admin |
| Lender/borrower | User wallets | Their own actions | User-controlled | Cancel/close; issuer can deauthorize |
| Fee recipient | `.env.local`/wallet | Receives fees | Config change | No funds at risk beyond fees |
| CI secrets | GitHub secrets | Cron/DB | Rotate | Revoke + rotate |

Rules:

- **No secret in the repo, ever.** `.gitignore` covers `.env*` (except `.env.example`), `deployments/*.local.json`,
  `*.pem`, `.stellar/`.
- Demo keys are clearly labelled "testnet demo, no value" and are never reused on mainnet.
- The web app has **no** signing key. The only server secrets are `DATABASE_URL` and `CRON_SECRET`.
- Production guidance: admin = 2-of-3 multisig or a smart account with policies; issuer = their existing custody setup;
  oracle = aggregator.

---

## 7. Operational security

| Surface | Control |
| --- | --- |
| RPC | Fixed URLs from env; timeouts; retries; never trust a single response for a decision the contract makes |
| Database | Least-privilege user; SSL; no PII; migrations reviewed; backups not required for derived data |
| API | zod validation, rate limits, no verbose errors in production, security headers |
| Frontend | CSP (`default-src 'self'`; connect to RPC/Horizon; no inline scripts except Next nonce), `frame-ancestors 'none'`, `Referrer-Policy: strict-origin-when-cross-origin`, no third-party analytics with wallet data |
| Dependencies | Exact pins for chain-critical packages, lockfiles committed, `pnpm audit` in CI (non-blocking during hackathon), no postinstall scripts from unknown packages |
| Logs | No secrets, no full XDR by default; log tx hashes and error codes |
| CI | Least-privilege `GITHUB_TOKEN`; secrets only for scheduled verify/cron; branch protection on `main` |
| Domain | HTTPS only; the demo URL is stated in the README and video; warn about phishing lookalikes |

### 7.1 Security headers (Next config)

```js
const securityHeaders = [
  { key: "Content-Security-Policy", value: [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline'",          // Next requires inline bootstrap; tighten with nonce if time
      "connect-src 'self' https://soroban-testnet.stellar.org https://horizon-testnet.stellar.org",
      "img-src 'self' data:",
      "style-src 'self' 'unsafe-inline'",
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "form-action 'self'",
    ].join("; ") },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];
```

Wallet extensions may require `connect-src` additions per wallet; document any change.

---

## 8. Compliance positioning (not legal advice)

### 8.1 What Apstar is

- Infrastructure for **permissioned counterparties** that an issuer has already authorized on-chain.
- A **repo**: title to the collateral transfers to the desk for the term and returns on repurchase. Economically secured
  lending; legally a sale and repurchase, documented by the on-chain state and (in production) a master agreement.
- **Not** a custodian: the desk holds collateral only during a trade, has no admin withdrawal path, and does not hold
  user keys.
- **Not** an issuer, fund, exchange or broker: no tokens are created by Apstar; no retail offering; no fiat rails.

### 8.2 Requirement → mechanism → evidence

| Requirement | Mechanism | Evidence |
| --- | --- | --- |
| Only eligible parties hold the token | Issuer `AUTH_REQUIRED`; trustline/SAC authorization; desk checks `authorized()` | Issuer console; `authorized` calls; C-32/C-33 |
| Transfer restrictions are honoured | The token enforces them; the desk never bypasses; deliveries defer into holds | C-45/C-65; issuer flags |
| Audit trail | Typed events for every transition; indexer; explorer | `/verify`, `events` table |
| Segregation of duties | Separate issuer/lender/borrower/admin keys; no admin fund access | Auth matrix; function inventory |
| Fair close-out | Pre-agreed formula; NAV at close; excess returned; shortfall recorded | `quote`, C-57/C-61 |
| No rehypothecation | Collateral is not lent out or pledged elsewhere by the desk | Code review: only transfers to the recorded party |
| Predictable economics | Fixed rate/term; actual/360; fee disclosed; no utilization curve | UI dialogs; docs 02 |
| Transparency | Public chain, public evidence, honest limitations | README, verify page |

### 8.3 What is explicitly out of scope

- KYC/AML onboarding and sanctions screening — performed by the **issuer**, who authorizes addresses.
- Securities law classification, offering memoranda, investor accreditation — requires counsel.
- Custody licensing, deposit-taking, lending licences — jurisdiction-specific; a mainnet pilot needs local advice.
- Tax treatment of a repo (sale/repurchase vs loan) — depends on jurisdiction; the UI does not give tax advice.
- Privacy of amounts — all amounts are public in this build (confidential tokens are a future option, not a claim).

### 8.4 Language rules for the team

| Say | Do not say |
| --- | --- |
| "Infrastructure for authorized counterparties" | "Anyone can earn yield" |
| "Secured by collateral and issuer controls" | "Risk-free" / "guaranteed" |
| "Testnet demo; unaudited" | "Production-ready" |
| "Demo instrument that mirrors issuer flags" | "Tokenized T-bills" (without "demo") |
| "Close-out at NAV with excess returned" | "Liquidation protection" |

---

## 9. Incident response

### 9.1 Severity

| Sev | Example | Response time (hackathon) |
| --- | --- | --- |
| S1 | Funds can be stolen; evidence fraudulent | Immediate: pause, stop demo, disclose |
| S2 | Demo broken; wrong numbers shown | 1 hour: fix or disable the affected screen |
| S3 | Data stale; UI bug | Same day; document |

### 9.2 Playbook

1. **Detect:** `/api/health`, `pnpm verify`, user report, explorer anomalies.
2. **Contain:** admin `set_paused(true)` (blocks new risk only); disable the affected UI action; if the deployment is
   compromised, take the site down rather than show a false state.
3. **Assess:** identify contracts and keys involved; compare on-chain state with the read model; capture hashes/logs.
4. **Remediate:** publish a corrected NAV; release holds; upgrade with a fixed wasm; rotate keys; redeploy and update the
   manifest.
5. **Communicate:** README "Known issues" + BUIDL update + video description; state exactly what happened and what is
   safe.
6. **Postmortem:** timeline, root cause, what invariant failed, new test added. Store in `docs/postmortems/`.

### 9.3 Compromised key runbook

| Key | Steps |
| --- | --- |
| Issuer | Stop minting; deauthorize suspicious addresses; if the issuer account itself is compromised, create a new issuer/asset, redeploy the desk config, update the manifest, and disclose. Existing trades can still close, but deliveries may hold. |
| Admin | `set_paused(true)` from the multisig/backup if available; otherwise announce and redeploy a new desk. Never upgrade to an unknown wasm. |
| Oracle admin | Publish the correct price immediately; rotate the oracle admin; if the oracle contract is compromised, register a new oracle address on the desk (`set_collateral`) and disclose. |
| Deployer/CI | Rotate GitHub/Vercel/DB secrets; audit commits; rebuild from a clean clone; compare wasm hashes. |

---

## 10. Audit readiness checklist (for after the hackathon)

- [ ] Threat model reviewed by an external auditor (this doc as input).
- [ ] 100% branch coverage on `math.rs`; property tests with ≥ 10k cases.
- [ ] Auth matrix asserted for every entrypoint.
- [ ] Storage/TTL analysis with worst-case dormancy.
- [ ] Oracle interface hardened (TWAP/median, multiple feeds, deviation circuit breaker).
- [ ] Admin powers documented; upgrade path moved to multisig + timelock.
- [ ] Issuer integration documented (flags, trustlines, multisig, clawback policy).
- [ ] Reentrancy analysis for any future non-SAC token support.
- [ ] Fuzz the full lifecycle with a stateful fuzzer (Soroban-Fuzzer style).
- [ ] Independent reproduction of the wasm hash and deployment manifest.
- [ ] Legal review of the repo master agreement and jurisdictional posture.
- [ ] Bug bounty / disclosure policy published with a security contact.

---

## 11. Disclosure

`SECURITY.md` (added in AP-056) must contain:

- Supported versions (the testnet deployment and the current `main`).
- A private contact (email or GitHub security advisory).
- A 90-day coordinated disclosure window.
- A note that the demo holds no real value and that testnet assets are not money.
- A request not to test against the production demo with automated scanners (rate limits).

---

## 12. Honest limitations (repeat them)

1. Testnet only; contracts unaudited.
2. Demo instruments, not real fund shares or USDC.
3. Single-key issuer and oracle admin in the demo; production needs multisig and aggregator feeds.
4. No legal wrapper, no KYC, no retail offering, no fiat rails.
5. No privacy of amounts; the chain is public.
6. Roll requires a wallet that can sign Soroban auth entries (or the script).
7. Admin can pause new risk (by design) and upgrade the contract (trust assumption).
8. Credit risk remains: a borrower can default; the lender's protection is the haircut + close-out, not a guarantee.
