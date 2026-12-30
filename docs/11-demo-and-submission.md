# 11 · Demo, evidence and DoraHacks submission

**Status:** ✅ frozen · **Owner:** demo lead · **Deadline:** 2026-12-29 **20:00 UTC** · **Submit by 17:00 UTC**

> **Recording note (2026-12-30):** use [`18-demo-recording-script.md`](18-demo-recording-script.md) for the video.
> It matches the live app (read-only issuer console, terminal NAV/authorization calls, current numbers). The shot list
> and narration below are kept as the original planning archive.

A hackathon is judged on what is shown and what can be verified, not on what exists. This document is the script, the
asset list and the submission copy. Rehearse it twice; record it once; submit early.

---

## 1. The story in one line

> **Treasuries hold $6B of tokenized funds on Stellar and use almost none of it, because redeeming is slow and pooled
> lenders can't handle daily NAV and issuer restrictions. Apstar is term repo: borrow against the fund shares, keep the
> yield, settle atomically, and let the issuer's own controls govern eligibility.**

Every scene must reinforce one of: **atomic**, **fixed-term**, **compliance-native**, **verifiable**.

---

## 2. Demo constraints

| Constraint | Decision |
| --- | --- |
| Length | 3:45 target, 4:00 hard cap |
| Format | Screen recording + voiceover; 1080p; captions optional |
| Live vs scripted | Live testnet, recorded in one take if possible; pre-recorded fallback clips allowed **only** for chain steps that were actually executed |
| Wallets | Borrower and lender in the same browser (two profiles or import/switch); issuer separate profile |
| Data | Seeded demo offers may exist, but the video shows a fresh offer and a fresh trade |
| No fake data | Never show a balance, hash or success state that is not on-chain |
| Labelling | Say "testnet", "demo instrument" at least once each, on screen and in narration |

---

## 3. Pre-record checklist (T-30 minutes)

- [ ] Deployments are current; `deployments/testnet.json` matches the live contracts.
- [ ] `pnpm verify` is green.
- [ ] Indexer caught up (`/api/health` shows lag < 20 ledgers).
- [ ] NAV is fresh (< 1 h) for the opening scene.
- [ ] Demo lender has ≥ 200,000 TUSDC; borrower has ≥ 500,000 TBILL and ≥ 5,000 TUSDC.
- [ ] Borrower, lender, desk and fee recipient are authorized on TBILL.
- [ ] A 7-day offer and a 60-second offer are ready to post (do not rely on old offers). Optional: `./scripts/run-demo.sh --offer-only` posts a fresh open offer; re-run the indexer so `/desk` shows it.
- [ ] Chain data is indexed: `pnpm indexer:once`; `/api/health` and `/api/verify` are green.
- [ ] Oracle admin (issuer) wallet is connected and can publish NAV.
- [ ] Browser zoom 100%, notifications off, bookmarks hidden, one tab per scene.
- [ ] Explorer tabs pre-opened for the open tx and the default tx.
- [ ] Terminal font ≥ 16 pt for the verify/tests scene.
- [ ] Screen recorder set to 1080p30, mic tested, no system sounds.

---

## 4. Shot list

| # | Time | Screen | Action |
| --- | --- | --- | --- |
| 1 | 0:00–0:18 | Landing hero | Slow scroll from H1 to the live stats strip |
| 2 | 0:18–0:32 | Landing "Repo vs pool" table | Hover the compliance row |
| 3 | 0:32–0:48 | Issuer console | Show flags + authorize table; authorize the desk (already done? show a re-authorization) |
| 4 | 0:48–1:05 | Issuer console → Publish NAV | Publish 1.0000; show timestamp/age |
| 5 | 1:05–1:20 | Desk → Post offer sheet | 100,000 TUSDC, 5.25%, 2%, 7 days; confirm dialog; sign |
| 6 | 1:20–1:45 | Desk → Open repo dialog | 100,000; show collateral 102,000 + interest 102.08; sign; toast |
| 7 | 1:45–1:58 | Explorer | Open the tx: two transfers + `trade_opened`, one hash |
| 8 | 1:58–2:12 | Trade detail | Show ratio gauge, metrics, timeline |
| 9 | 2:12–2:22 | Issuer console | Publish NAV 0.97 (NAV shock) |
| 10 | 2:22–2:35 | Trade detail → Margin call | Ratio 98.92% < 101%; call with 1 h deadline |
| 11 | 2:35–2:50 | Top up | Pre-filled 2,138.8960482 TBILL; ratio back to ~101% |
| 12 | 2:50–3:05 | Close repo | Repay 100,014.58; collateral back; balances reconcile |
| 13 | 3:05–3:20 | Second trade (60 s, 3% haircut at NAV 0.97) → Claim default | Lender receives 51,553.9089347; borrower excess 1,538.8745705 |
| 14 | 3:20–3:33 | Issuer → deauthorize borrower → release hold | Hold card, then release after re-auth |
| 15 | 3:33–3:50 | Verify page | Green evidence, wasm hashes, test count |
| 16 | 3:50–4:00 | Landing/footer | Closing line + URL |

If time is tight, drop scene 14 (hold) from the video but keep it in the README and live app; **never** drop scene 7
(atomic DvP) or 15 (verify).

---

## 5. Narration script (word-for-word, ~560 words ≈ 3:45)

> **0:00 — Problem.**
> "Stellar holds more than six billion dollars of tokenized Treasuries. About a tenth of one percent of it is put to
> work. The reason is simple: these are transfer-restricted fund tokens with a once-a-day NAV. If a treasury needs cash
> for three days, it redeems, waits, pays fees and loses yield — because pooled lenders need 24/7 prices and liquidators."
>
> **0:18 — The primitive.**
> "Apstar is a term repo desk. Fixed term, fixed rate, bilateral. The borrower delivers fund shares to the desk and
> receives cash in the same transaction. No liquidators. The issuer decides who is eligible, and the desk reads that
> directly from the token."
>
> **0:32 — Compliance.**
> "This is the transfer agent console. The TBILL demo instrument has Stellar's real issuer flags: authorization
> required, revocable, clawback enabled. The desk is a contract address, so it is authorized on the Stellar Asset
> Contract. The borrower and lender are authorized on their trustlines. The desk itself never has compliance powers — it
> only reads them."
>
> **0:48 — NAV.**
> "The demo feed publishes a NAV of 1.0000 with a timestamp. Any consumer can read it through SEP-40, so swapping this
> for RedStone or Reflector is a config change."
>
> **1:05 — Offer.**
> "The lender posts one hundred thousand test dollars at five point two five percent for seven days, with a two percent
> haircut. Posting escrows the cash in the contract — you can see it leave the wallet."
>
> **1:20 — Open.**
> "The borrower takes it. The desk reads the NAV, computes the haircut, checks that both parties are authorized, and
> moves one hundred two thousand TBILL in and one hundred thousand TUSDC out — atomically. The dialog shows exactly what
> moves before signing."
>
> **1:45 — Explorer.**
> "One transaction hash. Two transfers and the trade event. There is no state in which the borrower has the cash
> without the collateral posted, or the reverse."
>
> **1:58 — Position.**
> "The position shows accrued interest, collateral value, and the ratio against the maintenance threshold. Interest is
> actual over three-sixty with a one-day minimum."
>
> **2:12 — Shock.**
> "Now the NAV drops to ninety-seven cents. This is the scenario that breaks pooled protocols on a weekend. Here it
> simply triggers a margin call."
>
> **2:22 — Margin call.**
> "The lender calls margin. The ratio is ninety-eight point nine four percent against a required one hundred one
> percent, and the borrower has one hour."
>
> **2:35 — Top up.**
> "The borrower tops up two thousand one hundred thirty-eight point nine TBILL — the exact amount the contract computed — and the position is
> healthy again."
>
> **2:50 — Close.**
> "The next day, the borrower repurchases early. Principal plus one day of interest, the desk fee split out, collateral
> returned. The fund position was never sold, so the yield was never lost."
>
> **3:05 — Default.**
> "If the borrower disappears, the lender closes out after maturity and grace. The contract values the debt at NAV,
> gives the lender that much collateral and returns the excess to the borrower. No auction, no liquidation bot."
>
> **3:20 — Hold.**
> "And if the issuer deauthorizes the borrower before delivery? The desk does not trap the assets and it does not
> bypass the issuer. It holds them, visibly, and releases them when authorization returns — or to the original owner
> after a timeout."
>
> **3:33 — Verify.**
> "Every claim in this video has a transaction hash on the verify page. The page re-reads each one from the network, and
> checks the deployed wasm hash. Thirty-plus contract tests, clippy clean, CI green."
>
> **3:50 — Close.**
> "Apstar. Finance the Treasuries you already hold. Testnet demo, unaudited, TBILL and TUSDC are demo instruments.
> The repo and the evidence are public."

Delivery notes: 145–160 words per minute, pause after numbers, never say "revolutionary", never say "risk-free".

---

## 6. Demo failure playbook

| Failure | Recovery on camera | Never |
| --- | --- | --- |
| Wallet popup doesn't appear | Refresh, reconnect, retry once; if it persists, cut to the pre-recorded clip of the same step | Pretend the tx succeeded |
| RPC slow / tx pending | Keep the hash visible, open explorer, continue narrating the timeline | Claim a pending tx is final |
| Indexer lag | Use "Refresh from chain" or reload `/api/book`; explain the read model | Show stale data as live |
| NAV stale | Publish a fresh NAV on camera (it is a feature demo) | Skip the staleness guard |
| Wrong network in wallet | Switch network on camera; mention the guard | Ignore it |
| A number differs from the script | Say the actual number; the formulas are on screen | Edit the voiceover to hide it |
| Internet dies | Use the pre-recorded clips and be explicit: "pre-recorded from the same deployment" | Re-record with different contracts |

Record a **clean take** of scenes 5–14 in one session so fallbacks match the final deployment.

---

## 7. Screenshots for the BUIDL and README

Capture at 1440×900 (plus one mobile) after the final deployment:

1. `01-landing.png` — hero + live stats.
2. `02-desk.png` — offer book with a live offer.
3. `03-open-dialog.png` — the atomic DvP summary (collateral + cash).
4. `04-trade.png` — ratio gauge + timeline.
5. `05-margin.png` — NAV shock + margin call dialog.
6. `06-default.png` — close-out split.
7. `07-issuer.png` — flags + authorization table.
8. `08-verify.png` — green evidence table.
9. `09-mobile.png` — desk at 390×844.

Store in `evidence/screens/` and reference in README with relative links. Compress to < 300 KB each (WebP or PNG-8).

---

## 8. Judge reproduction guide (include in README and BUIDL)

### 8.1 Verify without trusting us (2 minutes)

```bash
git clone https://github.com/<org>/Apstar && cd Apstar
pnpm install
pnpm verify          # re-reads every evidence tx + wasm hash from Soroban RPC
```

Expected: a table of hashes with `SUCCESS`, and `0 failed`.

### 8.2 Run the app against the deployed testnet contracts (3 minutes)

```bash
pnpm install
pnpm dev             # http://localhost:3000, reads deployments/testnet.json
```

The app is read-only until a wallet connects. Read the desk, the trades and the verify page without a wallet.

### 8.3 Full self-contained run (10 minutes, P1)

```bash
./scripts/judge-run.sh
```

This script (see doc 14, task AP-053) bootstraps **fresh** accounts with Friendbot, issues its own TBILL/TUSDC, deploys
its own oracle and desk, runs the full lifecycle with assertions, writes `evidence/judge-run.json`, and prints a summary.
It needs no secrets from us and does not touch the production demo state.

If the script is not finished by the freeze, the README must say so and point judges to `pnpm verify` + the live app
instead. Do not advertise a command that does not work.

---

## 9. DoraHacks BUIDL copy

### 9.1 Fields

| Field | Value |
| --- | --- |
| Title | **Apstar — term repo for tokenized Treasuries on Stellar** |
| Tagline (≤ 100 chars) | *Borrow stablecoins against tokenized Treasuries. Keep the yield. Atomic, compliant, fixed-term.* |
| Category | DeFi / RWA / Infrastructure |
| Track | As required by the hackathon form (RWA or DeFi) |
| Repo | `https://github.com/<org>/Apstar` (MIT) |
| Live app | `<APP_URL>` |
| Video | `<VIDEO_URL>` (≤ 4:00) |
| Contract IDs | desk, oracle, TBILL SAC, TUSDC SAC (from `deployments/testnet.json`) |
| Wasm hashes | desk + oracle |
| Evidence | link to `evidence/evidence.json` and the `/verify` page |
| Team | names/handles as registered |

### 9.2 Description (paste-ready, ~750 words)

> ## What it is
>
> Apstar is a compliance-aware **term repo desk** for tokenized Treasuries on Stellar. A treasury that holds tokenized
> T-bills or money-market funds can borrow stablecoins against them for a fixed term at a fixed rate — without
> redeeming the fund, losing yield, or waiting for T+1.
>
> Cash and collateral move in **one atomic transaction** in about five seconds. Interest accrues actual/360. The issuer's
> own Stellar transfer controls (`AUTH_REQUIRED`, `AUTH_REVOCABLE`, clawback) decide who may hold the collateral, and the
> desk reads them directly from the token.
>
> ## The problem
>
> Stellar carries **$6B+ of tokenized RWAs** (12.7% of the global market, #4 chain) but only **~0.1%** is used in DeFi.
> Holders who need short-term liquidity must redeem: cut-off times, T+1 settlement, fees, lost yield. Pooled lenders
> cannot absorb daily-NAV, transfer-restricted fund shares at scale — they depend on 24/7 prices and liquidation bots.
> Institutions finance **$7.5T/month** of tokenized Treasuries via repo, but on private ledgers (Broadridge DLR,
> J.P. Morgan Kinexys) that fintechs, anchors, market makers and crypto-native funds cannot access. The Stellar
> Development Foundation's own 2026 review names the next step: assets *"posted as collateral, financed in repo, or spent
> in a payment."*
>
> ## How it works
>
> 1. **Lenders post funded offers** — cash is escrowed in the contract with rate, haircut, term, collateral and expiry.
> 2. **Borrowers open atomically** — the desk reads a SEP-40 NAV with a staleness guard, computes the haircut, checks
>    issuer authorization for both parties and the desk, then moves collateral in and cash out in a single invocation.
> 3. **The lifecycle is on-chain** — early repurchase with actual/360 interest, margin call → top-up → deadline, roll
>    with both signatures, and default close-out at NAV with the excess returned to the borrower.
> 4. **Compliance is native** — if the issuer deauthorizes a counterparty before delivery, the desk places the assets in
>    a visible compliance hold, releasable by anyone once authorization returns (or to the original owner after a
>    timeout). There is no admin key that can seize funds.
>
> ## Why Stellar
>
> - The **Stellar Asset Contract applies issuer controls to contract balances**, so regulated fund tokens can be
>   financed without a bespoke permission layer. An ERC-20 cannot express this natively.
> - **SEP-40 feeds** (Reflector, RedStone) already price tokenized Treasuries on Stellar. Our demo oracle implements the
>   identical consumer interface, so production is a config change.
> - **~5s ledgers and negligible fees** make daily and intraday repo economical.
> - **Protocol 30 (Bell)** brings W-address references and ML-DSA verification for future institutional work.
>
> ## What is live
>
> - `apstar_desk` and `apstar_oracle` on Stellar testnet (addresses and wasm hashes below).
> - Web app: live desk, blotter, trade detail with on-chain timeline, issuer console, NAV transparency page, and a verify
>   page that re-reads every transaction hash from RPC.
> - **30+ Rust tests** including real `AUTH_REQUIRED` paths, stale-NAV failures, margin lifecycle, holds and close-out
>   math; clippy `-D warnings`; CI on every push.
> - `evidence/evidence.json` contains every demo transaction; `pnpm verify` re-checks them.
>
> ## Judging map
>
> - **Working product (30):** live app, one-command local run, every claim backed by a tx hash, fresh deployment inside
>   the submission window.
> - **Innovation (25):** the first public-chain term repo for tokenized Treasuries we found; compliance read from the token;
>   an on-chain margin lifecycle that pooled protocols cannot express.
> - **Market fit (25):** $6B idle, 0.1% utilised, $7.5T/month private repo precedent, SDF-stated priority, named buyer
>   personas and a bps-on-interest revenue model.
> - **Code quality (20):** contract tests, typed errors, checked 256-bit math, generated TypeScript bindings,
>   zod-validated API, CI, documented security model.
>
> ## Limitations (stated, not hidden)
>
> Testnet only; contracts unaudited. `TBILL` and `TUSDC` are labelled demo instruments, not a real fund or USDC; their
> flags mirror real issuer controls. The demo NAV feed is admin-published (production points at RedStone/Reflector). The
> desk has no legal wrapper and is not offered to retail.
>
> ## Roadmap
>
> Audit → mainnet pilot with an issuer partner → RedStone/Reflector feeds in production → white-label desks for issuers
> → repo-rate benchmark data product → EURC/EUTBL leg and DTCC-connected assets.
>
> **Links:** repo · live app · video · verify page · docs.

### 9.3 Tags

`stellar`, `soroban`, `rwa`, `repo`, `defi`, `tokenized-treasuries`, `compliance`, `sep-40`, `atomic-swap`, `margin`.

### 9.4 What not to write

- No "guaranteed yield", "risk-free", "audited", "mainnet", "real USDC", "SEC-compliant".
- No unverifiable superlatives ("first ever" is defensible only as "first public-chain term repo we found among ~35
  inspected repos").
- No numbers without a source; use doc 15.

---

## 10. Submission-day timeline (2026-12-29)

| Time (UTC) | Task |
| --- | --- |
| 08:00 | Code freeze except demo-blocking fixes; tag `v1.0.0-hackathon` |
| 08:30 | Fresh in-window deployment (contracts + web); update manifest |
| 09:30 | Run e2e, regenerate evidence, `pnpm verify`, publish evidence, redeploy web |
| 10:30 | Final browser QA + screenshots |
| 11:30 | Record video (clean take); edit to ≤ 4:00; upload unlisted |
| 13:30 | Write BUIDL draft from §9; insert real links/hashes |
| 14:30 | Internal review: every claim has a link; no placeholder text |
| 15:30 | Submit to DoraHacks |
| 16:00 | Verify the submission page renders (video plays, links work, repo public) |
| 17:00 | Buffer closes; do not touch the deployment |
| 20:00 | **Hard deadline** |

If anything slips, submit at 17:00 with a known-good deployment and a shorter video. A submitted product with a 2-minute
video beats an unsubmitted 5-minute one.

---

## 11. Final submission checklist

- [ ] Repo is public, MIT licensed, contains no secrets.
- [ ] README: problem, architecture, contract IDs, wasm hashes, reproducible build command, three-command run, rubric
      mapping, limitations, screenshots.
- [ ] Live app URL loads; `/api/health` and `/api/verify` green.
- [ ] Video ≤ 4:00, audio intelligible, all numbers match the chain, "testnet"/"demo instrument" stated.
- [ ] Evidence complete: setup, NAV, offer, open, margin, top-up, close, default, hold — each with a hash.
- [ ] `pnpm verify` passes from a clean clone.
- [ ] Contract tests ≥ 30; CI badge green at the submitted commit.
- [ ] `deployments/testnet.json` matches the live contracts; no stale addresses in README.
- [ ] BUIDL description has no placeholder links; tags set; category correct.
- [ ] Screenshots uploaded and visible.
- [ ] Submission confirmation captured (screenshot/URL) for the team log.
- [ ] Deployment untouched after submission.
