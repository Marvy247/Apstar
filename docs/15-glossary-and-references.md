# 15 · Glossary, verified facts and references

**Status:** ✅ frozen · **Last verified:** 2026-12-25 · **Owner:** research

Use this document before repeating any number in the UI, README, video or BUIDL. If a claim is not here, it is not
cleared. If it is marked **UNVERIFIED**, either verify it or soften it.

---

## 1. Glossary

### 1.1 Repo and finance

| Term | Definition |
| --- | --- |
| **Repo (repurchase agreement)** | A sale of securities with a simultaneous agreement to repurchase them later at a higher price. Economically a secured, fixed-term, fixed-rate loan; legally a sale and repurchase. |
| **Repurchase / close** | The second leg: the borrower repays cash plus interest and receives the collateral back. |
| **Principal** | The cash lent, in token base units. |
| **Rate (APR)** | Annualised simple interest in basis points, actual/360 day count. |
| **Term** | Duration from open to maturity, in seconds (1 minute – 365 days). |
| **Haircut / initial margin** | Extra collateral above the loan. 2% ⇒ 102 of collateral per 100 of cash. |
| **Maintenance margin** | Coverage ratio at which the lender may call for more collateral (e.g. 1% above debt). |
| **LTV** | Loan-to-value: principal ÷ collateral value. At a 2% haircut, initial LTV ≈ 98.04%. |
| **Margin call** | Formal demand for additional collateral with a deadline. |
| **Top-up** | Additional collateral supplied by the borrower. |
| **Roll** | Both parties agree to extend maturity at a new rate; accrued interest is settled in cash. |
| **Close-out / default** | After maturity + grace (or a missed margin deadline), the lender receives collateral worth the debt at NAV; excess returns to the borrower. |
| **DvP (delivery versus payment)** | Atomic exchange of an asset and cash in one settlement. Here: one Soroban invocation. |
| **NAV** | Net asset value per fund share, integer with 14 decimals in this build. |
| **Actual/360** | Day-count convention: interest = principal × rate × days ÷ 360. The desk applies a one-day minimum accrual. |
| **Basis point (bp)** | 0.01%. 10,000 bps = 100%. |
| **RFQ** | Request for quote; bilateral price discovery. Apstar's offer book is a public RFQ book. |
| **GC / special** | General collateral vs a specific security; out of scope (single collateral per trade). |
| **Haircut close-out** | Selling collateral at a discount; **not** used here — Apstar values at NAV and returns the excess. |

### 1.2 Stellar and Soroban

| Term | Definition |
| --- | --- |
| **Soroban** | Stellar's smart-contract platform (Rust → wasm). |
| **SAC (Stellar Asset Contract)** | The built-in contract wrapping a Stellar classic asset; implements SEP-41 plus admin functions (`mint`, `clawback`, `set_authorized`, `authorized`, `set_admin`, `trust`). |
| **Trustline** | A classic ledger entry authorizing an account to hold an issued asset; carries authorization flags. |
| **`AUTH_REQUIRED`** | Issuer flag: holders (accounts and contract addresses) must be explicitly authorized before receiving the asset. |
| **`AUTH_REVOCABLE`** | Issuer flag: authorization can be revoked. |
| **`AUTH_CLAWBACK_ENABLED`** | Issuer flag: the issuer may claw back balances created while the flag was set. |
| **`authorized(addr)`** | SAC function returning whether an address may use its balance (trustline state for `G…`, contract balance state for `C…`). |
| **SEP-40** | Standard oracle consumer interface: `base`, `assets`, `decimals`, `resolution`, `price`, `prices`, `lastprice`, returning `PriceData { price, timestamp }`. |
| **SEP-41** | Standard token interface (allowance, balance, transfer, burn, approve/transfer_from, decimals, name, symbol). |
| **TTL / rent** | Soroban storage entries have a time-to-live in ledgers; contracts extend it (CAP-78 allows precise extension). |
| **Footprint** | The ledger entries a transaction will read/write; simulation discovers it. |
| **Simulation** | RPC dry-run that returns resource requirements, auth entries and the return value; `prepareTransaction` assembles it. |
| **Auth entry** | A signed Soroban authorization record for a non-source address (used for co-signing, smart accounts). |
| **Source-account authorization** | When the transaction source is the address being authorized, the envelope signature suffices; no separate auth entry. |
| **`MuxedAddress` / W address** | An address plus a 64-bit id for tagging transfers (CAP-67 for `M…`, CAP-84 for `W…` contract addresses in Protocol 30). |
| **Protocol 30 ("Bell")** | Nov 23 2026 release: CAP-84 W addresses, CAP-87 ML-DSA verification, CAP-88 millisecond closes. |
| **CAP-71/73/74/75/77/78/80/82/83/85/86/87/88** | Protocol 25–30 changes referenced in the research; see §3. |
| **XDR** | External Data Representation, the binary encoding of Stellar transactions and ledger entries. |
| **Ledger** | A block; ~5 s close time. Timestamps are Unix seconds. |
| **Friendbot** | Testnet faucet (`https://friendbot.stellar.org?addr=G…`). |

### 1.3 Apstar terms

| Term | Definition |
| --- | --- |
| **Desk** | The `apstar_desk` contract and the UI page showing the offer book. |
| **Offer** | A funded lend offer: maker, cash token, collateral token, size, rate, haircut, term, expiry, min fill. |
| **Trade** | An open repo created against an offer. |
| **Escrow** | Cash held by the desk for unfilled offers (`Escrowed(cash_token)`). |
| **Hold** | A deferred collateral delivery because the recipient is not currently authorized by the issuer. Up to two per trade, released by index. |
| **Fallback** | The address that receives a held amount after the hold timeout (the original owner). |
| **Quote** | The contract's read-only view of a trade: accrued interest, debt, collateral value, ratio, top-up needed, allowed actions. |
| **`can_*` flags** | `can_close`, `can_margin_call`, `can_top_up`, `can_claim_default`, `can_roll` — the UI must not compute these itself. |
| **Demo instrument** | `TBILL` / `TUSDC`, testnet-only tokens whose flags mirror real issuer controls. |
| **Evidence** | `evidence/evidence.json`: every demo transaction hash with a description, re-checked by `pnpm verify`. |

---

## 2. Verified facts used in the product narrative

Confidence: **High** = primary source or verified on 2026-12-25; **Medium** = credible secondary analysis; **Low** =
single/unverified source (do not repeat without checking).

| # | Fact | Value | Confidence | Source |
| --- | --- | --- | --- | --- |
| F1 | Tokenized RWAs on Stellar | **$6B+**, 12.7% global share, #4 chain | High | Stellar 2026 year in review (Dec 21 2026) |
| F2 | Share of Stellar RWAs used in DeFi | **~0.1%** | Medium | RedStone / Allium analyses (Oct–Dec 2026) |
| F3 | Blend TVL / RWA-specific pools | ~$127M total; ~$2M in RWA pools | Medium | RedStone blog (2026) |
| F4 | Templar TVL on Stellar | ~$8.4M | Medium | RedStone blog (2026) |
| F5 | Broadridge DLR tokenized repo volume | **~$359B/day, $7.5T/month** (Sept 2026) | High | Broadridge press release (2026) |
| F6 | SDF's stated next step | assets *"posted as collateral, financed in repo, or spent in a payment"* | High | Stellar 2026 year in review |
| F7 | Hackathon scale (snapshot) | ~1,079 builds, ~1,975 hackers | Medium | DoraHacks page snapshot (2026-12-25; page blocked direct fetch) |
| F8 | Prize pool / rubric | $10,000 in XLM across 10 places; Working 30 · Innovation 25 · Market fit 25 · Code quality 20 | Medium | Full Orbit rules summaries |
| F9 | Deadline | 2026-12-29 20:00 UTC | High | DoraHacks rules snapshot |
| F10 | USDC CCTP V2 on Stellar | Mainnet since May 19 2026; domain 27; inbound 15–19 min standard / 8–20 s fast | Medium | WhaleHub / Stella cross-chain docs |
| F11 | x402 on Stellar | Mainnet facilitator; SEP-41 assets; defaults USDC | High | developers.stellar.org agentic payments docs |
| F12 | MPP on Stellar | Mainnet + testnet; `@stellar/mpp` 0.7.1 (verified 2026-12-25) | High | npm + docs |
| F13 | Confidential tokens | Testnet developer preview; non-ZK UltraHonk verifier caveat; Remura mainnet pilot Dec 11 2026 | Medium | Stellar docs, research notes |
| F14 | ZK verifiers | BN254 host functions (CAP-74), Poseidon (CAP-75), UltraHonk verifier audited Sept 2026 | Medium | Stellar ZK skill docs |
| F15 | W addresses | CAP-84 in Protocol 30 (Nov 23 2026); cannot be storage keys | High | Stellar Bell docs |
| F16 | ML-DSA | CAP-87, FIPS 204, host functions in Protocol 30 | High | Stellar Bell docs |
| F17 | SEP-40 interface | Exact 7 functions + `PriceData`/`Asset` as implemented | High | SEP-0040 (verified 2026-12-25) |
| F18 | SAC authorization semantics | `AUTH_REQUIRED` requires `set_authorized` for contract addresses; `AUTH_REVOCABLE` required to revoke; clawback only for balances created with the flag | High | Stellar docs (verified 2026-12-25) |
| F19 | SAC `authorized` | Exists on `StellarAssetClient`; returns authorization state | High | soroban-sdk `token.rs` (verified 2026-12-25) |
| F20 | Test issuer flags | `env.register_stellar_asset_contract_v2(issuer)` returns `.issuer().set_flag(IssuerFlags::RequiredFlag)` | High | Stellar docs + SD source (verified 2026-12-25) |
| F21 | Toolchain versions | soroban-sdk `30.1.0` (2026-12-18), CLI 30.x, JS SDK 17.5.0, Wallets Kit 2.8.0 | High | GitHub releases + npm (verified 2026-12-25) |
| F22 | Wallets Kit V3 | `3.0.0-beta.2` — beta, not used | High | npm (verified 2026-12-25) |
| F23 | Cargo target | `wasm32v1-none` required by CLI 30 | High | Stellar docs |
| F24 | RWA issuer base | Spiko SAFO $1.65B on Stellar, EUTBL; Ondo USDY; Franklin BENJI; Etherfuse CETES/USTRY; WisdomTree; Janus/Centrifuge deJTRSY/deJAAA | Medium | Stellar 2026 year in review |
| F25 | Blend staleness rule | Rejects prices older than 24h → RWA pools freeze on weekends | Medium | RedStone blog / research notes |
| F26 | Intra-African trade | $213.8B; FX liquidity is the top constraint | Medium | Guardian Nigeria / AfDB via research (context only) |
| F27 | Competition saturation | ≥6 agent spend vaults, ≥5 escrows, 3× "OrbitGuard"; no term repo found among ~35 inspected repos | Medium | Research DB (not a census of 1,079 builds) |
| F28 | Adjacent hackathon entries | Haircut, Beacon, Mercury, Navline, BellVault, QuasarVault, Fisc, Berth, PensionRail | Medium | Public repos listed in §4 |

**Do not** state or imply:
- "We are the only team working on RWA collateral on Stellar." (False; four adjacent entries.)
- "First ever repo on any chain." (Broadridge/Kinexys exist privately; say "first public-chain term repo we found".)
- "Audited", "mainnet-ready", "risk-free", "guaranteed yield", "real USDC" in the hackathon build.

---

## 3. Protocol and ecosystem facts (condensed)

| Upgrade | Date | Relevant capability | How Apstar uses it |
| --- | --- | --- | --- |
| Protocol 25 "X-Ray" | Jan 22 2026 | CAP-74 BN254 host functions, CAP-75 Poseidon | Not used in v1 (future ZK eligibility proofs) |
| Protocol 26 "Yardstick" | May 6 2026 | CAP-73 SAC `trust`, CAP-78 precise TTL, CAP-80 BN254 MSM, CAP-82 checked 256-bit math | `trust` for payouts (P2); `I256` math; precise TTL for trades |
| Protocol 27 "Zipper" | Jul 8 2026 | CAP-71 auth delegation, address-bound credentials | Future smart-account co-signing |
| Protocol 28 "Adapter" | Sep 16 2026 | CAP-83 faster consensus, CAP-85 external executables, CAP-86 sparse host functions | Future per-tenant desk upgrades |
| Protocol 29 | Oct 1 2026 | Security fixes only | — |
| Protocol 30 "Bell" | Nov 23 2026 | CAP-84 W addresses, CAP-87 ML-DSA, CAP-88 ms closes | P2: per-deal W references; future PQ treasuries |

| Ecosystem piece | State | Notes |
| --- | --- | --- |
| Smart Account Kit | Testnet; contracts audited, SDK/relayer/indexer unaudited | P2 passkey borrower; issue #51 session-key caveat |
| x402 facilitator | Mainnet + testnet | Not used; category saturated |
| MPP | Mainnet + testnet | Not used; category saturated |
| Confidential tokens | Testnet preview | Not used; privacy is out of scope |
| CCTP V2 | Mainnet | Not used; out of scope |
| Reflector | Mainnet + testnet, SEP-40 | Production feed option |
| RedStone on Stellar | Mainnet, 47–55 feeds, 18+ SEP-40 | Production feed option; transparency page |
| Blend / Templar | Mainnet | Adjacent incumbents, not integrations |

---

## 4. Sources

### 4.1 Hackathon and market

1. Stellar Hacks: Full Orbit — DoraHacks: `https://dorahacks.io/hackathon/stellar-hacks-full-orbit` *(blocked from
   automated fetch; figures via search snapshot 2026-12-25)*
2. Full Orbit rules summary: `https://devgrantsdaily.com/items/2026-12-11-stellar-hacks-full-orbit/`
3. Full Orbit submissions open (ad-hoc news): `https://www.ad-hoc-news.de/boerse/news/marktberichte/stellar-price-full-orbit-hackathon-opens-submissions/70672012`
4. Stellar 2026 year in review: `https://stellar.org/blog/foundation-news/stellar-2026-year-in-review`
5. Stellar institutional finance Q3 2026 (Allium): `https://cdn.prod.website-files.com/6a28a84d9525ef655a2a27a5/6af2eb004dd2addd044af4fa_6af2eac7ac8faa339354e1da_stellar-institutional-finance-on-an-open-global-network.pdf`
6. RWAs $4.1B / 0.1% utilization analysis: `https://github.com/Ricosworks1/blockchain-payment-flow-analysis/releases/tag/market-update-stellar-meridian-4b-rwa-utilization-gap-oct-2026`
7. State of RWA 2026: `https://www.stobox.io/reports/state-of-rwa-2026`

### 4.2 Repo market precedent

8. Broadridge DLR (G7 collateral): `https://www.broadridge.com/press-release/2026/broadridge-brings-g7-securities-to-institutional-tokenized-repo`
9. Tokenized collateral scorecard: `https://ghandley.substack.com/p/the-tokenisation-scorecard`
10. Tokenized collateral haircut treatment: `https://coincub.com/blog/tokenized-collateral/`

### 4.3 Protocol and developer docs

11. Stellar protocol upgrades: `https://stellar.org/protocol-upgrades`
12. Yardstick (Protocol 26): `https://stellar.org/blog/foundation-news/yardstick-stellar-protocol-26`
13. Introducing Bell (Protocol 30): `https://stellar.org/blog/developers/introducing-bell-protocol-30-on-stellar`
14. Bell upgrade guide: `https://stellar.org/blog/developers/bell-protocol-30-upgrade-guide`
15. Q3 2026 tokenholder report (Zipper, Adapter, 29): `https://blockworks.com/api/investor-report/stellar-token-holder-report-q3-2026/pdf`
16. SAC docs (flags, `authorized`, W addresses, `trust`): `https://developers.stellar.org/docs/tokens/stellar-asset-contract`
17. Signing Soroban invocations (source vs auth-entry): `https://developers.stellar.org/docs/build/guides/transactions/signing-soroban-invocations`
18. Stellar CLI: `https://developers.stellar.org/docs/tools/cli`
19. Deploy an SAC (cookbook): `https://developers.stellar.org/docs/tools/cli/cookbook/deploy-stellar-asset-contract`
20. SEP-40: `https://github.com/stellar/stellar-protocol/blob/master/ecosystem/sep-0040.md`
21. soroban-sdk token interface: `https://github.com/stellar/rs-soroban-sdk/blob/main/soroban-sdk/src/token.rs`
22. soroban-sdk releases: `https://github.com/stellar/rs-soroban-sdk/releases`
23. Stellar Wallets Kit: `https://github.com/Creit-Tech/Stellar-Wallets-Kit` · docs `https://stellarwalletskit.dev`
24. Smart Account Kit: `https://github.com/stellar/smart-account-kit` (issue #51)
25. Agentic payments (x402/MPP): `https://developers.stellar.org/docs/build/agentic-payments`
26. Privacy (confidential tokens, SPP, verifiers): `https://developers.stellar.org/docs/build/apps/privacy`
27. ZK proofs skill: `https://github.com/stellar/stellar-dev-skill/blob/main/skills/zk-proofs/SKILL.md`
28. Cross-chain skill: `https://www.skills.sh/stellar/stellar-dev-skill/cross-chain`
29. USDC bridging / CCTP details: `https://whalehub.io/blog/bridge-usdc-to-stellar`

### 4.4 Oracles and RWA

30. RedStone: pricing RWAs on Stellar: `https://www.redstone.finance/blog/from-issuance-to-markets-pricing-rwas-on-stellar`
31. RedStone adopts SEP-40: `https://blog.redstone.finance/2026/06/04/reliability-at-scale-redstone-and-the-data-standard-for-stellars-rwa-moment`
32. Remura confidential USDC pilot: `https://github.com/Remi-FZC-LLC/stellar-confidential-token`

### 4.5 Competition inspected (selected)

33. Haircut: `https://github.com/PhiBao/haircut-stellar`
34. Beacon: `https://github.com/Chizihn/beacon`
35. Mercury: `https://github.com/Imdavid21/Mercury`
36. Navline: `https://github.com/galaxygaming9999-hub/navline`
37. OrbitGuard: `https://github.com/dorithesky/orbitguard`
38. Berth: `https://github.com/Androlic1/berth`
39. Fisc: `https://github.com/Ultraviolet01/Fisc`
40. PensionRail: `https://github.com/Abbagigo13/pension-rail`

Full submission and ecosystem datasets: `stellar-hackathon-project-research/src/db/seed-data.ts` (35 submissions,
23 ecosystem entries, 15 scored concepts, 24 tasks, 35 sources).

---

## 5. Unverified or environment-dependent items

| Item | Status | How to verify before use |
| --- | --- | --- |
| Exact DoraHacks prize split and judging weights | Snapshot only | Read the live BUIDL page/rules while logged in |
| Reflector testnet contract ID (`CCYOZJ…RN63`) | UNVERIFIED fragment | Resolve from Reflector docs/app; store in the manifest |
| RedStone testnet contract ID (`CBIHT4…6BK3`) | UNVERIFIED fragment | Same; do not hardcode |
| RedStone mainnet feed addresses for USDY/deJTRSY | UNVERIFIED | Query the provider; verify `decimals`/`assets`/`lastprice` |
| Circle testnet USDC address and faucet throughput | Environment-dependent | Use only if the faucet supports the demo; otherwise TUSDC |
| Blend/Templar TVL figures | Time-sensitive | Treat as of the cited date only |
| Smart Account Kit compatibility with Protocol 30 | Likely, not tested | P2 only; test before promising |
| Wallet support for `signAuthEntry` per wallet | Varies | Test Varial/Freighter; fall back to the roll script |
| Vercel cron minimum interval | Plan-dependent | Check the plan; GitHub Actions fallback exists |
| Wasm hash reproducibility across machines | Likely with pinned toolchain | Build twice on two machines; record both hashes if they differ |

---

## 6. Version verification log (2026-12-25)

| Package / tool | Version checked | Source |
| --- | --- | --- |
| `soroban-sdk` | `30.1.0` | GitHub release `v30.1.0` (2026-12-18) |
| Stellar CLI | `30.x` (≥ 30.0.1) | Stellar docs |
| `@stellar/stellar-sdk` | `17.5.0` | npm registry `latest` |
| `@creit.tech/stellar-wallets-kit` | `2.8.0` | npm registry `latest` |
| `@stellar-wallets-kit/*` (V3) | `3.0.0-beta.2` — **not used** | npm registry |
| `next` | `16.5.3` | npm registry |
| `react` | `19.3.1` | npm registry |
| `drizzle-orm` | `0.45.4` | npm registry |
| `zod` | `4.6.7` | npm registry |
| `@stellar/mpp` | `0.7.1` | npm registry (context only) |
| `wasm32v1-none` target | required | Stellar docs |

Pinning policy: chain-critical packages use exact versions and committed lockfiles; see doc 01 §5.

---

## 7. Naming record

| Old | New | Notes |
| --- | --- | --- |
| Apogee Repo | **Apstar** | Product, contracts, packages, repo, brand |
| `repo_desk` | `apstar_desk` | Contract alias and crate `apstar-desk` |
| `nav_oracle` | `apstar_oracle` | Contract alias and crate `apstar-oracle` |
| Research app title | unchanged | `stellar-hackathon-project-research/` remains a historical research artefact |
| Dashboard template | unchanged | `dashboard/` is a UI reference only |

Any occurrence of "Apogee" outside `00 §1` and this table is a bug, caught by the CI guardrail.

---

## 8. How to add a claim

1. Find a primary source (official docs, issuer page, press release) — prefer it over a news summary.
2. Record: fact, value, confidence, source URL, date verified.
3. If it affects the product narrative, add it to doc 00 and cite this file.
4. If you cannot verify it, mark **UNVERIFIED** and remove it from user-facing copy.
5. Numbers with dates must include the date ("as of Sept 2026") whenever they appear in UI or video.

---

## 9. Citations in the product

- Landing page: a small footnote "Sources in docs/15" linking to this file (GitHub) or a `/sources` anchor.
- BUIDL: link F1/F5/F6 explicitly; avoid a wall of links.
- Video: say the source name aloud once ("Broadridge reports about seven and a half trillion dollars a month").
- README: a compact "Market context" table with three rows and links.

Never invent a citation. If a judge clicks a link, it must resolve to something that supports the claim.
