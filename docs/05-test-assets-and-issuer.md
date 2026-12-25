# 05 · Test assets, issuer controls and the issuer console

**Status:** ✅ frozen · **Owner:** contracts + ops · **Depends on:** `02 §8`, `04`

Apstar's compliance story is only credible if the demo assets behave exactly like regulated fund tokens. This document
defines the two test instruments, the exact Stellar flags, how to issue and authorize them, and what the issuer console
may and may not do.

> **Labelling rule (MUST):** every screen, README line, BUIDL field and video frame that mentions `TBILL` or `TUSDC`
> describes them as **testnet demo instruments**, not a real fund or real USDC. The ticker is `TBILL`, the cash token is
> `TUSDC` (test dollar), never `USDC`.

---

## 1. The two instruments

| Instrument | Role | Type | Code | Issuer | Decimals | Flags |
| --- | --- | --- | --- | --- | --- | --- |
| **TBILL** | Collateral | Stellar classic asset + SAC | `TBILL` | demo transfer agent (`ISSUER_G`) | 7 | `AUTH_REQUIRED` \| `AUTH_REVOCABLE` \| `AUTH_CLAWBACK_ENABLED` |
| **TUSDC** | Cash | Stellar classic asset + SAC | `TUSDC` | demo treasury (`CASH_ISSUER_G`) | 7 | none (open asset) |

> **Why two issuer accounts:** Stellar issuer flags are per **account**, not per asset. If one account issued both
> instruments, `AUTH_REQUIRED`/`AUTH_CLAWBACK_ENABLED` would also apply to the cash token, which must stay open and
> free of clawback. `TBILL` therefore comes from the transfer-agent account (`ISSUER_G`) and `TUSDC` from a separate
> treasury account (`CASH_ISSUER_G`) with no flags.

Why classic assets and not contract tokens:

- They exercise the **real** Stellar Asset Contract, the same code that wraps USDY, BENJI, deJTRSY and every other
  issued fund token on Stellar.
- Issuer controls (`AUTH_REQUIRED`, `AUTH_REVOCABLE`, `AUTH_CLAWBACK_ENABLED`) are native and apply to contract
  balances, which is the entire Stellar-specific argument for Apstar.
- `stellar contract asset deploy` gives a deterministic SAC address, and `authorized()` reflects trustline state for
  `G...` accounts and contract-balance state for `C...` accounts.

Why not real USDC: the Circle testnet faucet is limited (20 per request / 2h per the research), which makes a scripted,
repeatable demo fragile. `TUSDC` is a self-issued test dollar, 1:1 by convention, labelled everywhere. Swapping in
Circle testnet USDC later is a config change (`set_cash_token`).

---

## 2. Roles and accounts

| Role | Env var | Funds | Purpose |
| --- | --- | --- | --- |
| Deployer | `DEPLOYER_SECRET` | 100 XLM (Friendbot) | Deploys contracts, pays fees for setup scripts |
| Issuer / transfer agent | `ISSUER_SECRET` | 50 XLM | Sets TBILL flags, mints TBILL, authorizes counterparties, publishes NAV (oracle admin) |
| Cash issuer / demo treasury | `CASH_ISSUER_SECRET` | 20 XLM | Issues and mints TUSDC only; no admin power over the desk |
| Desk treasury | `FEE_RECIPIENT_SECRET` | 20 XLM | Receives the desk fee; holds no admin power |
| Lender | `LENDER_SECRET` | 50 XLM + 1,000,000 TUSDC | Posts offers |
| Borrower | `BORROWER_SECRET` | 50 XLM + 500,000 TBILL | Opens and closes repos |
| Judge / viewer | — | Friendbot | Can connect a wallet, read everything, and (optionally) open against a seeded offer |

All secrets live in **`.env.local`** (git-ignored) and are generated during setup. Public addresses are written to
`deployments/testnet.json` and shown in the app as labelled demo roles.

**MUST NOT:** commit a secret, print a full secret in logs, or use these accounts on mainnet.

---

## 3. Setup sequence (idempotent)

`scripts/issue-assets.ts` performs steps 1–7 and can be re-run safely.

```
1. Generate + fund accounts (Friendbot) if they do not exist.
2. Set issuer flags on the TBILL issuer account:
   setOptions({ setFlags: AuthRequiredFlag | AuthRevocableFlag | AuthClawbackEnabledFlag })
   → flags = 1 | 2 | 8 = 11
3. Create trustlines for every G-role that will hold TBILL:
   changeTrust({ asset: TBILL })   // starts UNAUTHORIZED because AUTH_REQUIRED is set
4. Authorize each trustline:
   setTrustLineFlags({ trustor, asset: TBILL, flags: { authorized: true } })
5. Deploy the TBILL SAC and the TUSDC SAC (CLI), each from its own issuer:
   stellar contract asset deploy --asset "TBILL:$ISSUER_G" --source $DEPLOYER --network testnet
   stellar contract asset deploy --asset "TUSDC:$CASH_ISSUER_G" --source $DEPLOYER --network testnet
6. Authorize the desk contract address on the TBILL SAC (C-address path, after the desk is deployed):
   stellar contract invoke --id $TBILL_SAC --source $ISSUER --network testnet -- \
     set_authorized --id $DESK_ID --authorize true
7. Mint demo balances (an issuer payment is the classic-asset mint):
   from the TBILL issuer: 500,000 TBILL → borrower, 100,000 TBILL → lender, 20,000 TBILL → desk (dust for tests)
   from the cash issuer:  1,000,000 TUSDC → lender, 10,000 TUSDC → fee recipient, 5,000 TUSDC → borrower
8. Write deployments/testnet.json:
   { assets: { TBILL: { code, issuer, sac, flags: 11 }, TUSDC: { code, issuer, sac } },
     roles: { issuer, cashIssuer, lender, borrower, feeRecipient, deployer } }
```

### 3.1 Reference implementation (stellar-sdk 17)

```ts
import {
  Asset, BASE_FEE, Horizon, Keypair, Networks, Operation, TransactionBuilder, xdr,
  AuthRequiredFlag, AuthRevocableFlag, AuthClawbackEnabledFlag,
} from "@stellar/stellar-sdk";

const horizon = new Horizon.Server("https://horizon-testnet.stellar.org");
const passphrase = Networks.TESTNET;

async function submit(source: Keypair, ops: xdr.Operation[]) {
  const account = await horizon.loadAccount(source.publicKey());
  const tx = new TransactionBuilder(account, { fee: BASE_FEE, networkPassphrase: passphrase })
    .addOperation(...ops)
    .setTimeout(120)
    .build();
  tx.sign(source);
  return horizon.submitTransaction(tx);
}

// 2. Flags on the TBILL issuer only (do this BEFORE creating trustlines); the cash issuer stays flag-free
await submit(issuer, [
  Operation.setOptions({
    setFlags: AuthRequiredFlag | AuthRevocableFlag | AuthClawbackEnabledFlag,
  }),
]);

// 3-4. Trustline + authorization for a wallet that will hold TBILL
await submit(borrower, [Operation.changeTrust({ asset: tbill })]);
await submit(issuer, [
  Operation.setTrustLineFlags({
    trustor: borrower.publicKey(),
    asset: tbill,
    flags: { authorized: true },
  }),
]);

// 7. Mint (issuer → holder is a mint for a classic asset)
await submit(issuer, [
  Operation.payment({ destination: borrower.publicKey(), asset: tbill, amount: "500000" }),
]);
```

Notes:

- `AUTH_CLAWBACK_ENABLED` must be set **before** trustlines/contract balances are created for clawback to apply to them.
- With `AUTH_REQUIRED` set, a new trustline is created unauthorised; any payment to it fails with `op_src_no_trust` /
  `op_not_authorized` until step 4.
- Contract addresses (`C...`) do not have trustlines: the SAC stores their balance and authorization in contract data.
  Authorize them with the SAC's `set_authorized`, never with `setTrustLineFlags`.
- Funding: `https://friendbot.stellar.org?addr=<G...>` (testnet only). The setup script retries with backoff.

### 3.2 Verification commands (run after setup)

```bash
# SAC addresses
stellar contract id asset --network testnet --asset "TBILL:$ISSUER_G"
stellar contract id asset --network testnet --asset "TUSDC:$CASH_ISSUER_G"

# Authorization state (true/false)
stellar contract invoke --id "$TBILL_SAC" --network testnet -- authorized --id "$BORROWER_G"
stellar contract invoke --id "$TBILL_SAC" --network testnet -- authorized --id "$DESK_ID"

# Flags (Horizon)
curl -s "https://horizon-testnet.stellar.org/accounts/$ISSUER_G" | jq '.flags'
# expected: { auth_required: true, auth_revocable: true, auth_immutable: false, auth_clawback_enabled: true }
```

Record the outputs (addresses only) in `deployments/testnet.json`. Include the SAC addresses in the README and the verify
page.

---

## 4. Authorization semantics the desk relies on

| Address type | Where authorization lives | How the issuer changes it | What `authorized(addr)` returns |
| --- | --- | --- | --- |
| `G...` account | Trustline flags (`AUTHORIZED_FLAG`) | Classic `setTrustLineFlags` (issuer-signed) | Trustline authorization |
| `C...` contract (the desk) | Contract balance entry in SAC storage | SAC `set_authorized(addr, bool)` (admin-signed) | Contract balance authorization |
| Native XLM SAC | No admin, no authorization | — | `authorized` unsupported (`try_` → `Err`) |

Consequences for the product:

1. The desk checks `authorized()` for the **borrower**, the **lender** and **itself** before taking collateral. A
   deauthorized party cannot open or be paid collateral.
2. If the issuer deauthorizes a party **after** open, the position is not liquidated by the issuer; instead the desk
   holds delivery and waits (compliance hold). This is the correct institutional behaviour: the issuer controls
   eligibility, the desk controls settlement.
3. The desk never calls `set_authorized`, `clawback`, `mint` or `set_admin`. It has no compliance powers of its own. Say
   this explicitly in the demo — it is the trust argument.

---

## 5. Unit-test assets

Contract tests use the real SAC, not a mock, via `soroban-sdk` testutils:

```rust
use soroban_sdk::testutils::{Address as _, IssuerFlags};
use soroban_sdk::{token, Address, Env};

let env = Env::default();
env.mock_all_auths();

let issuer = Address::generate(&env);
let sac = env.register_stellar_asset_contract_v2(issuer.clone());
sac.issuer().set_flag(IssuerFlags::RequiredFlag);
sac.issuer().set_flag(IssuerFlags::RevocableFlag);
// Optional: sac.issuer().set_flag(IssuerFlags::ClawbackEnabledFlag);

let token = token::StellarAssetClient::new(&env, &sac.address());
// With RequiredFlag, the desk/borrower must be authorized before receiving:
token.set_authorized(&desk, &true);
token.set_authorized(&borrower, &true);
token.mint(&borrower, &amount);
```

This is verified against the current SDK docs (2026-12-25): `register_stellar_asset_contract_v2` returns a struct with
`.address()` and `.issuer()`, and `issuer().set_flag(IssuerFlags::…)` toggles issuer flags.

### 5.1 Optional mock collateral contract (`contracts/mock-collateral`)

Only needed to test the desk's **fail-open on non-SAC** path and to demonstrate composability. Minimal ABI:

```rust
// SEP-41 subset + authorization mirror
fn allowance(from, spender) -> i128
fn approve(from, spender, amount, live_until_ledger)
fn balance(id) -> i128
fn transfer(from, to: MuxedAddress, amount)
fn transfer_from(spender, from, to, amount)
fn burn(from, amount)
fn burn_from(spender, from, amount)
fn decimals() -> u32
fn name() -> String
fn symbol() -> String
// custom
fn set_authorized(admin, id, authorize)   // admin auth
fn authorized(id) -> bool
```

Tests: authorized party transfers; unauthorized party is rejected by the token; desk treats `Err` from
`try_authorized` as unrestricted **only** for tokens without the function.

---

## 6. Issuer console (UI)

Route `/issuer`. **Labelled:** "Testnet transfer agent console — demo only. These are demo instruments."

### 6.1 Read panel

| Element | Source |
| --- | --- |
| Issuer account, flags (`required`, `revocable`, `clawback`) | Horizon account flags |
| TBILL SAC address, total supply, desk balance | SAC + Horizon |
| Table of counterparties (label, address, type G/C, authorized, balance) | `authorized()` per address + registry in DB |
| Current NAV, timestamp, age | `apstar_oracle.lastprice` |

### 6.2 Actions

| Action | Implementation | Guardrails |
| --- | --- | --- |
| **Authorize address** | `G...` → `setTrustLineFlags({authorized:true})`; `C...` → SAC `set_authorized(addr,true)` | Confirm dialog naming the address and role; simulation first |
| **Deauthorize address** | Same with `false` | Warn: "Open trades may enter compliance hold; no funds are lost" |
| **Create trustline** | `changeTrust` from the issuer console only for the issuer's own accounts; other wallets must create their own | Explain in UI |
| **Publish NAV** | `apstar_oracle.set_price(asset, price, ts)` | Show the resulting age; confirm if the move is > 10% ("NAV shock") |
| **Mint demo tokens** | Issuer payment to a G holder; SAC `mint` to a C address | Only on testnet; labelled |
| **Set flags** | `setOptions` (one-time) | Displayed as "already configured"; disabled afterwards |

### 6.3 Required UX details

- Every action shows **which key will sign** (the connected wallet) and refuses if it is not the issuer/oracle admin.
- After a successful transaction: toast with hash + explorer link, and refresh the read panel from chain (not from DB).
- A "Judge demo shortcuts" card explains the two scenes: *authorize the desk* and *NAV shock*.
- No secrets are ever entered into the web app. The issuer connects their wallet like everyone else.
- If the connected wallet is not the issuer: read-only mode with a clear banner.

### 6.4 Scripted equivalent (used by the demo video fallback)

If the wallet flow misbehaves during recording, run:

```bash
./scripts/setup-issuer.sh          # flags + trustlines + SAC deploy + desk authorization
./scripts/publish-nav.sh 1.00      # publishes 1.0000
./scripts/publish-nav.sh 0.97      # NAV shock
./scripts/deauthorize.sh "$BORROWER_G"   # triggers the compliance-hold scene
./scripts/authorize.sh "$BORROWER_G"     # release path
```

The scripts write every hash to `evidence/evidence.json`. The video may show the CLI, but the live app must also work.

---

## 7. Demo asset balances (exact)

| Holder | TBILL | TUSDC | Why |
| --- | --- | --- | --- |
| Borrower | 500,000 | 5,000 | Collateral for trades + interest |
| Lender | 100,000 | 1,000,000 | Offer escrow + optional collateral |
| Fee recipient | 0 | 10,000 | Receives fees |
| Desk (contract) | 0 (starts) | 0 | Escrow arrives via offers |
| Issuer | remaining supply | remaining | Mint source |

The setup script asserts balances after minting and fails loudly if they differ. Friendbot funding is retried up to 5
times.

---

## 8. Compliance scenarios exercised by the demo

| # | Scenario | Steps | Expected |
| --- | --- | --- | --- |
| C1 | Desk not authorized | Deauthorize desk → `open` | `CounterpartyNotAuthorized`, no funds move |
| C2 | Borrower not authorized | Deauthorize borrower → `open` | `CounterpartyNotAuthorized` |
| C3 | Borrower deauthorized after open | Deauthorize borrower → `close` | Trade closes; collateral enters hold (beneficiary borrower) |
| C4 | Re-authorize and release | `authorized(true)` → `release_hold(trade, 0)` | Collateral delivered, `fallback_used = false` |
| C5 | Never re-authorize | Contract test advances the ledger past `hold_timeout_secs` → `release_hold` (unit test only; the live demo keeps 30 days) | Delivered to fallback (borrower), `fallback_used = true` |
| C6 | Lender deauthorized at default | Deauthorize lender → `claim_default` | Lender's share held; borrower excess delivered normally (two-leg holds) |

C3/C4 are the strongest 20 seconds in the demo: real issuer controls, real deferral, no lost funds, no admin rescue.

---

## 9. Failure handling

| Failure | Cause | Fix |
| --- | --- | --- |
| `op_not_authorized` on payment | Trustline not authorized after `AUTH_REQUIRED` | Run step 4 for that holder |
| `op_no_trust` | No trustline | `changeTrust` first |
| `op_low_reserve` | Account lacks XLM for a trustline/subentry | Friendbot or transfer XLM |
| SAC `set_authorized` fails | Signer is not the SAC admin (issuer) | Use the issuer key; verify with `admin()` |
| `authorized()` invocation fails | Address is not a SAC (e.g. XLM, or a contract token) | Expected; desk treats as unrestricted; do not use for XLM |
| Balance shows 0 after mint | Issuer paid to a different address or trustline unauthorized | Recheck addresses in `deployments/testnet.json` |
| Flags missing | Flags were set after trustline creation, or a different issuer key | Re-run setup; clawback flag must precede balance creation |

---

## 10. Checklist

- [ ] TBILL issuer flags = `auth_required + auth_revocable + auth_clawback_enabled`
- [ ] TUSDC issuer has no restrictive flags
- [ ] Trustlines exist and are authorized for borrower/lender/fee recipient
- [ ] SACs deployed; addresses recorded
- [ ] Desk address authorized on TBILL SAC
- [ ] Balances match §7
- [ ] `deployments/testnet.json` committed with **public** keys only
- [ ] Issuer console shows flags, authorization table and NAV age
- [ ] C1–C6 verified at least once, with hashes in evidence
- [ ] Every UI mention labelled as testnet demo instrument
