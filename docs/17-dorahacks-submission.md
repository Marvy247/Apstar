# 17 · DoraHacks submission (paste-ready)

**Event:** Stellar Hacks: Full Orbit (DoraHacks) · **Deadline:** 2026-12-29 20:00 UTC · **Submit by:** 17:00 UTC
**Status:** ready to paste. One item is missing: the demo video link (optional, but add it).

---

## 0. Before you paste

1. Open https://dorahacks.io/hackathon/stellar-hacks-full-orbit and click **Submit Build**.
2. Confirm the repo is public: https://github.com/Marvy247/Apstar (MIT).
3. Confirm the live app is up: https://apstar.vercel.app → `/api/health` shows `ok:true`.
   If `indexer.fresh` is `false`, run this first:

   ```bash
   set -a; . ./.env.local; set +a; INDEXER_MAX_PAGES=10 pnpm indexer:once
   ```

4. Record the demo video, upload it (YouTube unlisted or similar), and paste the link in place of
   `[PASTE VIDEO LINK]` in §2. If time is short, you can submit without the video and add it later.
5. Do not leave any `[SQUARE BRACKET]` text in the form.

---

## 1. Short fields

| Field | Value |
| --- | --- |
| Project name | **Apstar** |
| Tagline (95 chars) | Borrow stablecoins against tokenized Treasuries. Keep the yield. Atomic, compliant, fixed-term. |
| Category / track | DeFi · RWA · Infrastructure (the hackathon has no fixed theme) |
| Tags | `stellar`, `soroban`, `rwa`, `defi`, `repo`, `tokenized-treasuries`, `compliance`, `sep-40`, `stablecoins` |
| GitHub repo (required) | https://github.com/Marvy247/Apstar |
| Live app | https://apstar.vercel.app |
| Verify page | https://apstar.vercel.app/verify |
| Demo video | [PASTE VIDEO LINK] |
| License | MIT |
| Contact | add your registered DoraHacks name or handle |

### One-line description (if the form asks for a short summary)

> Apstar is a compliance-aware term repo desk for tokenized Treasuries on Stellar. Treasuries borrow
> stablecoins against the tokenized funds they already hold, in one atomic transaction, and keep the yield.

---

## 2. Description (paste this block into the Description field)

```markdown
## What it is

Apstar is a compliance-aware **term repo desk for tokenized Treasuries on Stellar**. A treasury that holds tokenized
T-bills or money-market funds can borrow stablecoins against them for a fixed term at a fixed rate — without
redeeming the fund, losing yield, or waiting for T+1.

Cash and collateral move in **one atomic transaction** in about five seconds. Interest accrues actual/360 with a
one-day minimum. The issuer's own Stellar transfer controls (`AUTH_REQUIRED`, `AUTH_REVOCABLE`,
`AUTH_CLAWBACK_ENABLED`) decide who may hold the collateral, and the desk reads them directly from the token.

**Live app:** https://apstar.vercel.app · **Repo (MIT):** https://github.com/Marvy247/Apstar ·
**Verify:** https://apstar.vercel.app/verify

## The problem

Stellar carries **$6B+ of tokenized RWAs** (12.7% of the global market, #4 chain), but only **~0.1%** is used in
DeFi. A holder who needs short-term cash must redeem: cut-off times, T+1 settlement, fees, lost yield.

Pooled lending protocols cannot absorb daily-NAV, transfer-restricted fund shares at scale — they depend on 24/7
prices and liquidation bots. Institutions finance **~$7.5T/month** of tokenized Treasuries through repo, but on
private ledgers that most builders cannot access. SDF's own 2026 year in review names the next step: assets
*"posted as collateral, financed in repo, or spent in a payment."*

## How it works

1. **Lenders post funded offers.** Cash is escrowed in the desk contract with rate, haircut, term, collateral
   and expiry.
2. **Borrowers open atomically.** The desk reads a SEP-40 NAV with a staleness guard, computes the haircut,
   checks issuer authorization for both parties and the desk, then moves collateral in and cash out in a single
   invocation.
3. **The lifecycle is on-chain.** Early repurchase with actual/360 interest, margin call → top-up → deadline, roll
   with both signatures, and default close-out at NAV with the excess returned to the borrower. The UI reads
   `quote()` from the contract instead of recomputing interest.
4. **Compliance is native.** If the issuer deauthorizes a counterparty before delivery, the desk places the
   assets in a visible compliance hold, releasable by anyone once authorization returns (or to the original owner
   after a timeout). There is no admin key that can seize funds.

## What is live (Stellar testnet, Protocol 30)

- `apstar_desk`: `CAS3GP3O4V6GO5PX33HKMIA65XETAXTTHPKXVS2IHVHXSWWO7MJYL4NO`
  — wasm `5483a97b93f1ecc04be67c408db0442952b9a2b5a5add4046973fb637a1d292c`
- `apstar_oracle`: `CBZ5X6LDTW7B25MSITGWTNRQRPJX4MCBK2B7LSTM7NEY7TGZVNB6UEPW`
  — wasm `ea244ca0c4a46dc12d048dfb93168f9e5a84fb85c556011dfde285564095c2e7`
- TBILL SAC: `CDH5EF7AG4EB2GSDF7KWXAN6Y4WC755PRJJZ2REYVY2MNXHYXECMXN45`
- TUSDC SAC: `CBNGH7APHBJHYG7J7SAO5QLOVYBLF6NDZZ5YRYERDWZX4ORFVPX6O7UY`
- **Web app:** landing, offer book, blotter, trade detail (NAV chart, `quote()` metrics, on-chain event timeline,
  action panel), issuer console, transparency page, and a verify page that re-reads every hash from RPC.
- **Browser-wallet signing** (Stellar Wallets Kit): connect → simulate → sign → submit. A live lender offer
  (#12) was posted from the browser wallet: `3668ed3d159a2eb12601016169e307b42436e759eef25e987a7b7d32f339469d`.
- **Evidence:** 63 recorded transactions are re-read from Soroban RPC by the `/verify` page and by `pnpm verify`:
  **63/63 SUCCESS**, and **2/2 wasm hashes match** the manifest.
- **Tests:** 68 Rust tests (50 desk + 18 oracle), including real `AUTH_REQUIRED` paths and stale-NAV failures;
  clippy `-D warnings`; 63 shared/config Vitest tests; 88 web tests; Playwright smoke tests; CI green on every push.

### Example transactions (all `SUCCESS` on testnet)

| Step | Transaction |
| --- | --- |
| Atomic open, trade #1 (102,000 TBILL in, 100,000 TUSDC out) | `1f3f122b00ee5c5eb0c2f22bb050c50430000fb14c7d5eb677910100e523ac11` |
| Wallet-posted offer #12 | `3668ed3d159a2eb12601016169e307b42436e759eef25e987a7b7d32f339469d` |
| NAV shock to 0.9700 | `703197610556fe4dbbc2c5bdd11656b9d01a608a50a20e753f4efb3081ac345a` |
| Margin call at 98.92% ratio | `c3b934df6d48f15fe6376822c3d156c272a4cf212b105f9426fdac6fdbaa27f4` |
| Default close-out, excess returned | `f467e5331787816869319d7edb9d6bac96c13d9c40df280d0b43880ec44b8ec9` |
| Compliance hold released | `7f55facc25a8291bdcec2e2e6a4262e0bcac72ee14daba92417fac2b706ad7c7` |

All 63 hashes are listed in `evidence/evidence.json`.

## Verify it yourself

```bash
git clone https://github.com/Marvy247/Apstar && cd Apstar
pnpm install
pnpm verify     # re-reads all 63 evidence txs + both wasm hashes from Soroban RPC
pnpm dev        # http://localhost:3000 (fixture mode, no env needed)
```

`pnpm verify` prints a table of hashes with `SUCCESS` and `0 failed`. The live `/verify` page does the same check
on every visit.

## Why Stellar

- **Issuer controls on contract balances.** The Stellar Asset Contract applies `AUTH_REQUIRED`, `AUTH_REVOCABLE`
  and clawback to any holder, including the desk contract. Regulated fund tokens can be financed without a bespoke
  permission layer. An ERC-20 cannot express this natively.
- **SEP-40 feeds.** Reflector and RedStone already price tokenized assets on Stellar. `apstar_oracle` implements
  the same consumer interface, so production is a config change.
- **~5s ledgers, negligible fees.** Daily and intraday repo is economical.
- **Protocol 30 (Bell).** W-address references and ML-DSA verification for future institutional work.

## Tech stack

Stellar testnet (Protocol 30) · Soroban contracts in Rust (SDK 30) · Next.js 16 / React 19 / Tailwind 4 ·
Drizzle + Postgres (Render) read model and event indexer · Stellar Wallets Kit 2.8 · generated TypeScript
bindings · Vitest, Playwright, Cargo tests · GitHub Actions CI.

## Judging map

- **Working product:** live contracts and app on testnet, browser-wallet transactions, live verify page,
  one-command local run.
- **Innovation:** a public-chain term repo desk for tokenized Treasuries; compliance read from the token; an
  on-chain margin lifecycle that pooled protocols cannot express.
- **Market fit:** $6B idle and ~0.1% utilised; $7.5T/month private repo precedent; SDF-stated priority; revenue
  model of bps on interest.
- **Code quality:** 68 Rust tests, clippy clean, typed errors, checked 256-bit math, generated TS bindings,
  zod-validated API, CI on every push.

## Scope notes

Testnet only; contracts are unaudited. `TBILL` and `TUSDC` are demo instruments; their flags mirror real issuer
controls. The demo NAV feed is published by a demo issuer key through `apstar_oracle`; production points at
RedStone/Reflector. No custody of user keys and no legal wrapper. Not offered to retail.

## Links

Repo (MIT): https://github.com/Marvy247/Apstar · Live app: https://apstar.vercel.app ·
Verify: https://apstar.vercel.app/verify · Docs: https://github.com/Marvy247/Apstar/blob/main/docs/README.md ·
Video: [PASTE VIDEO LINK]
```

---

## 3. Short description (use if the form has a character limit)

> Apstar is a compliance-aware term repo desk for tokenized Treasuries on Stellar. A treasury borrows stablecoins
> against the tokenized funds it already holds — fixed term, fixed rate — and keeps the yield. Cash and collateral
> move in one atomic transaction (~5s). The desk reads a SEP-40 NAV with a staleness guard, reads issuer
> authorization (`AUTH_REQUIRED`, `AUTH_REVOCABLE`, clawback) straight from the token, and handles margin calls,
> top-ups, rolls, early repurchase, default close-out at NAV, and compliance holds. Live on Stellar testnet:
> contracts, web app, browser-wallet signing, 63 recorded transactions re-checked from RPC (63/63 SUCCESS), 68
> Rust tests, CI green. Repo (MIT): https://github.com/Marvy247/Apstar · App: https://apstar.vercel.app · Verify:
> https://apstar.vercel.app/verify

---

## 4. Final checklist

- [ ] Repo is public and shows the new README.
- [ ] Live app loads; `/api/health` is `ok:true` and `indexer.fresh` is `true`; `/api/verify` is 63/63 + 2/2.
- [ ] Video link is pasted in §1 and §2 (or the video is omitted on purpose).
- [ ] No `[SQUARE BRACKET]` placeholder remains in any field.
- [ ] Tags and category are set.
- [ ] Submission confirmation (page or screenshot) is saved.

## 5. Do not write

- No "guaranteed", "risk-free", "audited", "mainnet", "real USDC", "SEC-compliant".
- No unverifiable superlatives.
- No numbers without a source (market facts are sourced in the README).
