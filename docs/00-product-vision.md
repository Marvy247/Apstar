# 00 · Product vision

> **One sentence.** Apstar is a compliance-aware term repo desk that lets treasuries borrow stablecoins against the
> tokenized Treasuries and money-market funds they already hold — keeping the yield, skipping redemption, and settling
> both legs atomically in about five seconds on Stellar.

**Status:** ✅ frozen · **Owner:** product · **Last verified:** 2026-12-25

---

## 1. Name

| Field | Value |
| --- | --- |
| Product name | **Apstar** |
| Former working name | *Apogee Repo* (used throughout the research app and the original MVP spec) |
| Why the change | "Apogee" reads as a generic orbit metaphor and collides with several hackathon entries; **Apstar** is short, ownable, pronounces identically in English and French, and keeps the *star* / *apoapsis* (the point of an orbit farthest from the body — "the position of maximum leverage") lineage. It also reads as a **desk** name, not a coin. |
| Technical naming | contracts `apstar_desk`, `apstar_oracle`; packages `@apstar/*`; CLI aliases `apstar_desk`, `apstar_oracle`; repo `Apstar` |
| Tagline | **"Finance the Treasuries you already hold."** |
| Alternative taglines | "Your T-bills shouldn't sit idle." · "Repo, not redemption." · "Collateral that respects the issuer." |
| Voice | Institutional and precise. Numbers before adjectives. No "revolutionary", no emoji in product UI. |

**Migration rule:** any remaining occurrence of "Apogee" in code, UI, docs or video is a **bug**. The only allowed
exceptions are the historical note in this section, the migration table in `15 §7`, and the one-line notes in the two
READMEs.

---

## 2. The problem

### 2.1 The gap, in numbers

| Fact | Number | Confidence | Source (see doc 15) |
| --- | --- | --- | --- |
| Tokenized RWAs on Stellar | **$6B+**, 12.7% global share, #4 chain | High | Stellar 2026 year in review, Dec 21 2026 |
| Share of those RWAs used in DeFi | **~0.1%** | Medium | RedStone / Allium analyses |
| Blend Protocol TVL | ~$127M total; RWA pools hold **~$2M** | Medium | RedStone, 2026 |
| Templar Protocol TVL | ~$8.4M, lending against deJAAA / deJTRSY / CETES / USTRY | Medium | RedStone, 2026 |
| Tokenized repo on Broadridge DLR (private ledger) | **~$359B/day**, $7.5T/month (Sept 2026) | High | Broadridge press release |
| SDF's stated next step | assets *"posted as collateral, financed in repo, or spent in a payment"* | High | Stellar 2026 year in review |

### 2.2 Why holders redeem instead of borrowing

A treasury holding 10,000,000 of a tokenized T-bill fund needs cash for three days. Today:

1. **Redeem** — submit before the fund cut-off, wait T+1 (sometimes T+2), pay a fee, and lose three days of yield.
   Re-subscribing later repeats the friction and may land at a different NAV.
2. **Borrow from a pooled protocol** — Blend/Templar-style pools accept only a small set of RWA collateral, apply a
   utilization curve, and depend on 24/7 pricing plus liquidators. Fund NAV is published **once per business day**;
   a 24-hour staleness rule freezes the market over a weekend. Permissionless pools also sit awkwardly with
   `AUTH_REQUIRED` fund tokens whose issuers must allowlist every holder, including the pool contract.
3. **Use a bank** — repo exists, but on private, permissioned ledgers (Broadridge DLR, J.P. Morgan Kinexys TCN) that
   only serve institutions already inside those walls. Fintechs, anchors, market makers and crypto-native funds cannot
   open an account there.

### 2.3 The insight

Repo — not lending — is the primitive that fits transfer-restricted, daily-NAV fund tokens:

| Property | Pooled lending | **Term repo (Apstar)** |
| --- | --- | --- |
| Price dependency | Continuous; freezes on stale feeds | NAV only at open, margin evaluation, roll and close-out |
| Liq. mechanism | Liquidators, discount auctions, 3 a.m. bots | Bilateral close-out at NAV with excess returned |
| Pricing | Utilization curve, shared pool | Fixed rate per trade, bilateral |
| Term | Open-ended | Fixed maturity, rollable by both parties |
| Compliance | Pool must be allowlisted by the issuer | Each counterparty is authorized by the issuer; the desk reads `authorized()` directly |
| Title | Collateral pledged inside a pool | Title transfers to the desk, returns on repurchase |

That is the product thesis. It is also why Apstar depends on Stellar specifically: **the Stellar Asset Contract
applies the issuer's transfer controls to contract balances**, so a repo desk can hold regulated fund shares in a
compliant way without inventing a permission layer.

---

## 3. Target users

### 3.1 Borrower — "Treasury Tunde"

| Attribute | Detail |
| --- | --- |
| Who | Treasurer / CFO of a fintech, anchor, market maker or crypto fund |
| Balance sheet | 2–50M in tokenized T-bills (USDY, SAFO, deJTRSY, BENJI-style), 100k–2M USDC operating buffer |
| Trigger | Payroll, exchange margin, settlement timing, an FX window, a client withdrawal spike |
| Today | Redeems, waits, loses yield, sometimes sells at a discount |
| Wants | 1–30 day liquidity, fixed cost known upfront, collateral stays theirs, no tax/accounting disposal event |
| Fears | Hidden liquidation, losing the position at a bad NAV, compliance breach with the issuer |
| Success | Cash in the account in seconds, at a rate they chose, with the fund position intact |

### 3.2 Lender — "Stablecoin Sara"

| Attribute | Detail |
| --- | --- |
| Who | Stablecoin treasury of an anchor/wallet/exchange, a fund, or a market maker with idle USDC |
| Balance sheet | 500k–20M USDC earning 0–2% or sitting idle |
| Trigger | Wants secured, short-dated, fixed-rate yield above the T-bill rate without taking delta risk |
| Today | Pooled lending (utilization-dependent), CEX earn products (counterparty risk), T-bills (settlement friction) |
| Wants | Known counterparty or known collateral, known term, known rate, a clear close-out process |
| Fears | Smart-contract risk, collateral that cannot be delivered because of issuer restrictions, race conditions |
| Success | Post an offer once, get filled, receive principal + interest, or receive collateral worth the debt |

### 3.3 Issuer / transfer agent — "Issuer Ifeoma"

| Attribute | Detail |
| --- | --- |
| Who | Tokenized fund issuer, transfer agent or anchor issuing a regulated instrument |
| Motivation | A token that can be financed is worth holding; financing deepens AUM and secondary demand |
| Control | `AUTH_REQUIRED` (only allowlisted holders), `AUTH_REVOCABLE` (deauthorize), `AUTH_CLAWBACK_ENABLED` |
| Needs | The desk must not bypass their allowlist; deauthorization must never trap assets or create a bypass |
| Success | Authorize the desk and each counterparty with one transaction each; see the flags respected on-chain |

### 3.4 Judge / reviewer — the fifth user

Judges build and run submissions and verify on-chain references. Apstar treats them as a persona: a **Verify** page,
`evidence.json`, a `pnpm verify` script and a three-command local run are product features, not documentation chores.

---

## 4. Jobs to be done

| # | Job | Current workaround | Apstar outcome |
| --- | --- | --- | --- |
| J1 | "Turn 3 days of fund exposure into cash without selling it" | Redeem + re-subscribe | Atomic repo open, close on day 3, yield retained |
| J2 | "Earn secured short-dated yield on idle USDC" | Pooled lending / CEX | Fixed-rate offer, fixed term, issuer-compliant collateral |
| J3 | "Prove to my board that the counterparty was eligible" | Screenshots, emails | `authorized()` check on-chain + authorization events + issuer console |
| J4 | "Handle a NAV drop without a fire sale" | Liquidation bots | Programmatic margin call → top-up deadline → close-out with excess returned |
| J5 | "Extend a position without unwinding it" | Close + reopen | `roll` with both signatures, interest settled in cash |
| J6 | "Verify this product actually works" | Trust the video | Live contract IDs, wasm hash, every tx hash re-checked via RPC |

---

## 5. Positioning

### 5.1 The one-slide comparison

| Capability | **Apstar** | Blend / Templar | Hackathon RWA lending (Haircut, Beacon, Mercury, Navline) | Broadridge DLR / Kinexys | Ondo Nexus |
| --- | --- | --- | --- | --- | --- |
| Primitive | Bilateral term repo, title transfer | Pooled over-collateralized loans | Pooled loans on Blend v2 | Term / intraday repo | Redemption |
| Pricing | Fixed rate per trade (RFQ book) | Utilization curve | Utilization curve | Negotiated | NAV |
| Continuous price needed | **No** — NAV at open/margin/close | Yes (24h staleness freeze) | Yes (NAV decay workarounds) | No | No |
| Honours issuer transfer restrictions | **Yes** — reads SAC `authorized()` for both parties | Partially (pool must be allowlisted) | Mock tokens only | Yes (private ledger) | Yes (KYC) |
| Default handling | Close-out at NAV, excess returned | Liquidation auction | Liquidation at a discount | Bilateral close-out | n/a |
| Margin-call lifecycle | **Yes** — call → top-up → claim | No (auto-liquidate) | No | Yes | n/a |
| Open to non-banks | **Yes** | Yes | Yes | No | KYC'd holders only |
| Public, verifiable settlement | **Yes** | Yes | Yes | No | Partly |

### 5.2 Competitive intelligence (from the research database)

- **Saturated in this hackathon — avoid:** agent spending-policy vaults (≥6, three literally named *OrbitGuard*),
  milestone escrows (≥5), subscriptions (Berth, OrbitPay, Paystream), generic x402/MPP demos, post-quantum treasuries
  (BellVault, QuasarVault, Weakest Signer).
- **Crowded but adjacent:** RWA collateral via pooled lending — Haircut (risk oracle), Beacon (private Blend pool,
  passkeys, dual oracle), Mercury (credit ratings + collateral desk), Navline (31 isolated Blend pools + NAV oracle).
  All are **pooled, liquidation-based**. None is a bilateral term repo. Their existence **validates** the RWA-collateral
  thesis; Apstar's differentiation is the primitive, the lifecycle, and the compliance read.
- **Incumbent proof:** Broadridge DLR (~$359B/day) and J.P. Morgan Kinexys TCN prove demand for tokenized repo but are
  permissioned. Ondo Nexus solves redemption, not financing.

**Do not claim** "no one is working on RWA collateral on Stellar". Claim: **"no term repo, and no compliance-aware
financing primitive that reads issuer authorization from the token."**

---

## 6. Why Stellar (the non-portable part)

1. **Issuer controls apply to contract balances.** With `AUTH_REQUIRED`, a contract address must be authorized by the
   issuer before it can hold the asset; `AUTH_REVOCABLE` allows deauthorization; `AUTH_CLAWBACK_ENABLED` allows
   clawback on contract balances created under the flag. An ERC-20 cannot express this without an extra permission
   layer. → `apstar_desk` reads `authorized(addr)` and holds collateral only for eligible parties.
2. **SEP-40 price feeds already exist for the assets.** Reflector (CEX/DEX, FX) and RedStone (47–55 feeds including
   USDY, BENJI, deJTRSY, deJAAA, CETES, USTRY, TESOURO, XAUm; 18+ SEP-40 compliant on mainnet). The desk consumes a
   standard interface, so the demo oracle is swappable in one config value.
3. **Cost and finality.** ~5 second ledgers and fees around $0.00001 make daily and intraday repo economical; a
   term repo is a handful of transactions, not a stream.
4. **CAP-78 precise TTL** lets a trade's storage rent be budgeted to its term; **CAP-84 W addresses** (Protocol 30)
   give per-deal references on transfers; **CAP-87 ML-DSA** is future-proofing for long-lived institutional accounts
   (P2, not required).
5. **Ecosystem alignment.** The SDF explicitly named repo as the next step for Stellar RWAs on Dec 21 2026.

---

## 7. Product principles

1. **The contract is the product.** If the lifecycle is not on-chain, it is not a feature. The UI is a window with
   buttons.
2. **Boring money, visible proofs.** No APY confetti. Every screen answers "what is my exposure right now?" and
   links to the transaction that changed it.
3. **Compliance is read, not asserted.** Authorization comes from the token. The issuer console demonstrates the
   controls; it does not replace them.
4. **Fail closed on price, fail safe on delivery.** Stale NAV blocks new risk (open, margin evaluation); a
   deauthorized counterparty never traps assets forever (hold + timeout + fallback).
5. **The judge is a user.** Reproducibility is a feature: evidence, verify page, scripted demo.
6. **One primitive, done completely.** Better to finish repo than to add a second primitive badly.

---

## 8. Scope

### 8.1 In scope (P0 — required)

- Lender posts / cancels an escrowed cash offer (rate, haircut, term, collateral, expiry, min fill).
- Borrower opens a repo against an offer: **atomic DvP** in one invocation, SEP-40 NAV with staleness guard, haircut
  math on-chain, collateral authorization check on both parties.
- Repurchase (`close`) with actual/360 interest, minimum one-day accrual, desk fee on interest.
- Default close-out after maturity + grace: lender receives collateral worth the debt at current NAV, excess returned.
- Compliance hold when a counterparty is deauthorized at delivery time, with permissionless release.
- Offer book, blotter, trade detail with event timeline + actions; wallet signing.
- Events indexer, API, verify page, evidence file, ≥30 contract tests, CI.

### 8.2 In scope (P1 — differentiating)

- Margin call → top-up → claim lifecycle with deadlines.
- Roll with dual authorization and cash interest settlement.
- Issuer console: authorize/deauthorize addresses, publish NAV (NAV shock demo).
- Transparency page with **real** RedStone mainnet NAVs (display-only).
- Repo-rate benchmark chart from on-chain trades; pause/upgrade admin functions.

### 8.3 Out of scope (P2 / explicitly not built)

- Passkey smart-account borrower with sponsored fees (Smart Account Kit) — P2 only if everything else is green.
- CAP-84 W-address deal references — documented extension, not required.
- Consuming Haircut-style attestations as a haircut input — narrative composability, not code.
- EURC/EUTBL euro leg, CCTP rebalancing, private payments, confidential amounts, AI agents, mobile app, multi-tenant
  white-label desks.
- Mainnet deployment, audit, legal wrapper, fiat rails, KYC integration.

**Cut order if behind:** P2 all → roll → issuer console UI (keep CLI) → transparency page → margin call UI (keep
contract + CLI). **Never cut:** atomic open, close, default close-out, NAV staleness, compliance check, tests, evidence,
verify page.

---

## 9. Success metrics

### 9.1 Hackathon (what we will be judged on)

| Metric | Target |
| --- | --- |
| Contract tests passing | ≥ 30, including `AUTH_REQUIRED` and stale-NAV failure paths |
| Demo lifecycle steps with tx hashes | 100% (≥ 12 hashes) |
| `pnpm verify` | Passes from a clean checkout |
| Time from `git clone` to running app | ≤ 10 minutes, three commands |
| Demo video length | ≤ 4:00 |
| Live app uptime during judging | 99%+ (Vercel + idempotent indexer) |
| Lighthouse performance (desk page) | ≥ 90 on desktop |

### 9.2 Product (post-hackathon, for the roadmap slide)

| Metric | 6-month target |
| --- | --- |
| Cumulative repo volume on testnet → mainnet pilot | $10M |
| Distinct borrower treasuries | 10 |
| Average trade size | $250k |
| Desk fee revenue | 2–5 bps of principal per trade |
| Time-to-cash for a borrower | < 1 minute end-to-end |
| Collateral utilization of partner issuer's AUM | 5% |

---

## 10. Business model

| Stream | Mechanics | Notes |
| --- | --- | --- |
| **Desk fee** | `fee_bps` of interest accrued, paid on close/roll. Demo default 1,000 bps of interest (10%) ≈ 1 bp of principal on a 7-day trade at 5.25% | Contract-enforced; `fee_recipient` configurable |
| **Issuer white-label** | Per-issuer desk deployment (factory in P2) with their token as the only eligible collateral; annual license + onboarding | Issuers want their token financeable |
| **Repo-rate benchmark** | Aggregate on-chain rates by term and collateral; API/data subscription | Broadridge already monetizes DLR data |
| **Premium RFQ** | Priority matching / larger limits for anchors and funds | Requires off-chain matching service |
| **Integration fees** | bps on volume routed through partner wallets/anchors | Later |

Unit economics sanity check: $10M of 7-day repo at 5.25% generates ~$10,208 of interest; at 10% of interest the desk
earns ~$1,021 per 7-day cycle, i.e. **~1 bp of principal per trade**. Revenue scales with turnover, not TVL — which is
the correct model for repo.

---

## 11. Objections and answers (rehearsed, used in the demo)

| Objection | Answer |
| --- | --- |
| "Isn't this just lending?" | Lending is pooled, open-ended, utilization-priced and liquidation-driven. Repo is bilateral, fixed-term, fixed-rate, title-transfer and closed out at NAV. The lifecycle (margin call, top-up, roll, close-out) is impossible in a pool. See §5.1. |
| "Your collateral is a mock." | Every token is labelled `TBILL` / `TUSDC`; the flags mirror a real fund token exactly (`AUTH_REQUIRED`, `AUTH_REVOCABLE`, clawback). The desk is token-agnostic: swapping in the USDY SAC is a config change. The transparency page shows **real** RedStone mainnet NAVs. |
| "What if the issuer deauthorizes the borrower?" | The desk checks `authorized()` at open, and on delivery. If a recipient is deauthorized, assets enter a **compliance hold**, releasable by anyone once authorization returns, or returned to the original owner after 30 days. No trapped funds, no bypass. |
| "What if NAV goes stale?" | `open`, margin evaluation and default valuation **fail closed** past `max_nav_age_secs` (default 36h). Close (repayment) always works. This is the design choice that lets daily NAV work. |
| "Why would a lender use this?" | Secured, fixed-rate, short-dated yield with known collateral, issuer-vetted counterparties, and a deterministic close-out. No liquidation bots required. |
| "Regulatory risk?" | Infrastructure for permissioned counterparties the issuer already authorizes. No retail offer, no custody, no securities issuance by Apstar. Compliance is enforced by the asset issuer's native controls. Documented in doc 13. |
| "Why now?" | SDF named repo on Dec 21 2026; $6B of RWA is on-chain; private repo is $7.5T/month; and we found no public-chain term repo. |

---

## 12. The 30-second pitch

> Stellar holds over six billion dollars of tokenized Treasuries, and about a tenth of one percent of it is put to work.
> The reason is simple: these are transfer-restricted fund tokens with a daily NAV, and pooled lenders need 24/7 prices
> and liquidators.
>
> Apstar is a term repo desk. A treasury borrows USDC against the fund shares it already holds, keeps the yield, and
> closes whenever it wants at a rate it agreed upfront. Collateral and cash move in one atomic transaction in five
> seconds. The issuer's own Stellar controls decide who is allowed to hold the collateral — we read them from the token
> instead of inventing a permission layer.
>
> Fixed term, fixed rate, no liquidators, and every step verifiable on-chain. That is repo — the way institutions
> finance seven and a half trillion dollars a month — finally on a public chain.

---

## 13. Non-goals for the hackathon (write these on the wall)

- Do not build a second product to hedge the pitch.
- Do not chase real issuer partnerships before submission.
- Do not add AI agents, chat, or x402 to look modern.
- Do not build a mobile app or a design system beyond what the six screens need.
- Do not deploy to mainnet.
- Do not promise features in the video that are not on testnet at recording time.

---

## 14. References

All market claims above are catalogued with URLs, dates and confidence levels in
[`15-glossary-and-references.md`](15-glossary-and-references.md). If a claim cannot be re-sourced, soften or remove it
before it reaches the BUIDL description or the video.
