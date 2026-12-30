# 18 · Demo recording script

**Status:** ready to record · **Updated:** 2026-12-30
**Target:** 3:25–3:40 clean cut · **Hard cap:** 4:00 · **Optional hold beat:** +25 s
**App:** https://apstar.vercel.app · **Repo:** https://github.com/Marvy247/Apstar

This is the script for the DoraHacks demo video. It matches the live app today. It replaces the shot list and
narration in [`11-demo-and-submission.md`](11-demo-and-submission.md); doc 11 stays as the original planning archive.

The video shows a real testnet lifecycle with real wallet signatures. Nothing is faked. The three things a judge
should remember when it ends:

1. **Atomic repo.** Cash and collateral move in one transaction. The fund is never redeemed.
2. **Issuer controls are native.** The desk reads Stellar issuer authorization from the token, not a private list.
3. **It is verifiable.** Contracts, transactions and wasm hashes can be re-read from RPC.

---

## 0. How to sound human

- Talk like you are showing this to one person at a desk. Do not announce. Do not read headings.
- Use short sentences and contractions. Pause after numbers.
- Slow down on the numbers and the wallet approvals. Let the confirmation toast breathe for a second.
- If you trip on a sentence, stop, say it again, and keep rolling. Cut it in editing.
- Say the number that is on screen. The expected values below are checks, not lines to force.
- No hype. Never say "revolutionary", "seamless", "risk-free" or "guaranteed".
- Skip the word "we" if "I" feels more natural. Do not switch back and forth.

Say **"testnet"** and **"demo instruments"** clearly. The UI repeats both; say them once in the opening and once at
the close.

---

## 1. Before you record

### 1.1 Terminal prep

Run this from the repo root. It loads the DB connection and keeps the indexer quiet and bounded.

```bash
set -a; . ./.env.local; set +a
export INDEXER_MAX_PAGES=10
pnpm indexer:once
```

The `stellar` CLI prints a `dotenv_parent_resolution` warning on this machine. The `-q` flag in the commands below
suppresses it. On a write, `stellar -q` may print only `null`; that is fine. Verify the result in the app after the
sync.

Publish **NAV 1.0000** before recording. This makes the opening trade clean and gives the NAV chart a fresh 1.0000
point before the drop.

```bash
stellar -q contract invoke \
  --id CBZ5X6LDTW7B25MSITGWTNRQRPJX4MCBK2B7LSTM7NEY7TGZVNB6UEPW \
  --source apstar-issuer --network testnet -- \
  set_price \
  --admin GAQYZ62VU57MMWNVBXZMBXPRS6VPPE7SPTGT6F4DWYYSPDNRGZOMMZ4B \
  --asset '{"Other":"TBILL"}' \
  --price 100000000000000 \
  --timestamp "$(date +%s)"

pnpm indexer:once
```

Check these before you open the recorder:

```bash
curl -s https://apstar.vercel.app/api/health
curl -s https://apstar.vercel.app/api/nav
```

Expected:

- `/api/health`: `"ok":true` and `"indexer":{"fresh":true,...}`.
- `/api/nav`: `"price":"100000000000000"` and `"stale":false`.
- `/api/verify` (or `/verify`): 63/63 evidence checks passed, 2/2 wasm hashes match.

`indexer.fresh` is based on lag ≤ 100 ledgers, which is roughly 8 minutes. Tick again right before you press record,
and before you submit on DoraHacks.

Also confirm these two things in the app (do not sign anything yet):

- `/trades/8` shows **Claim default** enabled. It is on its last leg of waiting; this is your main default demo.
- `/trades/6` is the backup matured trade if you need a second take. Do not claim either one until you are on a take
  you intend to keep.

### 1.2 Wallets and browser windows

Use **two Chrome profiles** so you never have to switch accounts on camera:

| Window | Connected wallet | Top bar shows | Starts at |
| --- | --- | --- | --- |
| Lender window (L) | Demo lender key from `.env.local` (`LENDER_SECRET`) | `GBXKRV…IUYV` | `/desk` |
| Borrower window (B) | Demo borrower key from `.env.local` (`BORROWER_SECRET`) | `GDYYUU…5N3M` | `/desk` |

Steps:

1. Install or open your testnet wallet (Varial / Freighter, xBull, etc.) in each profile and import the matching demo
   account. Both keys already exist in your local `.env.local`. Never show `.env.local` on camera.
2. Open `https://apstar.vercel.app/desk` in each profile.
3. Click **Connect wallet** → **Browser wallet** → approve in the extension. Wait for the "Wallet connected" toast.
4. Confirm the top-right address matches the table. If it does not, switch accounts in the wallet, click the address
   in the app → **Disconnect**, then connect again.
5. Keep both windows the same size and in the same place. Switch with Alt+Tab or the taskbar.

**Do not reload a page after connecting.** Wallet mode is not saved across page reloads. You will lose the connection.
Use the sidebar links instead. To make a server-rendered page show fresh data, click **Blotter** and then click the
trade again (or another page and back). That refreshes the data and keeps the wallet connected.

If you only want one browser profile, you can do it: change the active account in the wallet extension, click the app
address → **Disconnect**, then **Connect wallet** again. It works, but it adds clicks and dead air to the video.

Balances are ample for two or three takes: the lender has more than 100,000 TUSDC free, and the borrower has more
than 300,000 TBILL. If you abandon a take after opening a repo, leave it open; the next take still works. If you
abandon after the NAV drop, publish NAV 1.0000 again before the next take.

### 1.3 Screen and sound

- Record at 1920×1080, 30 fps (1440×900 is fine if your screen is that size). Crop to the browser or record the full
  screen with a clean desktop.
- Browser zoom 100–110%. Pick the setting where the dialogs and the small numbers are readable in the recording.
- Hide bookmarks bar and extensions, turn off notifications, close chat/email, and silence system sounds.
- Terminal: dark background, font at least 16 pt, window next to the browser.
- Keep the three terminal commands in a scratch file so you can paste them. They contain public contract and account
  IDs only. Never show secret keys.
- Mic test. Record a 5-second clip and listen before the real take.
- A little mouse movement is good. Do not circle things. Hover, pause, click.

### 1.4 Things that look clickable but are previews

Read this before recording. It prevents a wrong claim on camera:

- **Issuer console:** the **Publish**, status toggle, and **Release all authorized holds** buttons only show a toast in
  this build. They do not sign or send. Show the live flags and authorization table, then use the terminal for issuer
  writes. Do not click those buttons on camera.
- **Trade page:** the **Release hold** button on a hold card is also a preview toast. Use the terminal for the real
  release.
- **Page refresh:** wallet actions update the chain and show a toast, but the server-rendered page can show the old
  numbers until you navigate to another page and back. That is normal. Do not press reload.
- **Default page copy:** after a normal claim-default (borrower still authorized), do not linger on `/trades/8`. Its
  red banner assumes the excess went into a hold. For the clean cut, show the dialog and the confirmed toast, then go
  to Verify. For the hold version, the banner is accurate while the hold exists.

---

## 2. Numbers to check (fresh 100,000 TUSDC trade)

These apply when you accept the default offer (100,000 TUSDC, 5.25%, 7 days, 2% haircut), open it at NAV 1.0000, drop
NAV to 0.9700, top up, and close within 24 hours. Interest uses the one-day minimum, so the numbers stay fixed during
the recording.

| Moment | What should be on screen |
| --- | --- |
| New offer in book | Offer #`<new>` · Demo lender · 100,000.0000000 TUSDC · 5.25% · 7d 0h · 2.00% · min 1,000 |
| Open dialog | Collateral required **102,000 TBILL** · value **102,000 TUSDC** · interest at maturity **102.0833333 TUSDC** · desk fee **10.2083333** · total **100,102.0833333** |
| Trade just opened | Principal **100,000** · accrued interest **14.5833333** · debt **100,014.5833333** · collateral **102,000 TBILL** · value **102,000 TUSDC** · ratio **101.98%** · status **Open** |
| After NAV 0.9700 | Collateral value **98,940** · ratio **98.92%** · "Below 101% requirement" · top-up needed **2,138.8960482 TBILL** |
| After top-up | Collateral **104,138.8960** on the stat card (full: **104,138.8960482**) · ratio **101.00%** · status **Open** |
| Close dialog | Principal **100,000** · interest **14.5833333** · desk fee **1.4583333** · you pay **100,014.5833333** · collateral returned **104,138.8960482 TBILL** |
| Claim on trade #8 | Debt at NAV about **10,004.74 TUSDC** · lender receives about **10,314 TBILL** · borrower excess about **201 TBILL** |

Trade #8 is older than one day, so its debt keeps ticking up slowly with interest. Do not read the trade #8 claim
numbers as fixed. Say "about" and use what the dialog shows. Trade #6 has similar numbers.

Offer IDs and trade IDs go up with each take. Use the new IDs that appear in the app, not the example numbers.

---

## 3. Scene by scene

The timecodes are pacing targets. If you run long, cut the optional hold beat first, then shorten scene 4.

### Scene 1 · 0:00–0:16 · Landing

**Window:** either. Start at https://apstar.vercel.app at the top of the page.

**Do:** Let the hero sit for a second, then scroll slowly enough to show the live offer ticket and the stats strip.
Stop on the stats strip.

**Say:**

> Fund holders sit on billions of dollars of tokenized Treasuries on Stellar. Almost none of it works in DeFi. If you
> need cash, you redeem, wait a day, and lose the yield. Apstar is a repo desk: borrow against those fund shares and
> keep the yield.

**On screen:** headline "Finance the Treasuries you already hold", live testnet badges, live offer ticket, and stats
(principal outstanding, weighted rate, open offers, TBILL NAV 1.0000).

---

### Scene 2 · 0:16–0:42 · Post the lender offer

**Window:** L (lender, `GBXKRV…IUYV`). Start on **Offer book**.

**Do:**

1. Click **Post offer**. Leave the defaults: principal `100000`, rate `5.25`, term `7 days`, haircut `2`, minimum
   fill `1000`.
2. Click **Review & sign** → approve in the wallet extension.
3. Wait for the toast **"Post offer confirmed"**. Let it show for a second. Do not click the toast's Explorer action.

Do not navigate after this. The next scene switches to the borrower window and loads the fresh book there.

**Say:**

> This is the live testnet desk. Lenders post cash at a fixed rate and term. I'll post one hundred thousand test
> dollars at five point two five percent for seven days, with a two percent haircut. Signing escrows the cash in the
> contract.

**On screen:** the "Post a cash offer" dialog, wallet approval, then the confirmed toast. The offer appears on the
next refresh in the borrower window as the newest offer ID (for example, #13), with 100,000.0000000 TUSDC available.

**If nothing appears:** open the wallet extension, make sure it is unlocked and on testnet, and try the button once
more. Never continue as if it worked when it did not.

---

### Scene 3 · 0:42–1:07 · Open the repo

**Window:** B (borrower, `GDYYUU…5N3M`).

**Do:**

1. Click **Blotter**, then **Offer book**. Find the newest offer (the new offer ID from scene 2). Note the ID.
2. Click **Open repo** on that row.
3. In the dialog, click **Use max**. Pause for two seconds on the numbers.
4. Click **Simulate & sign** → approve in the wallet extension.
5. Wait for **"Open repo confirmed"**.
6. Click **Blotter**. The new trade is at the top (for example, #9). Click it. Note the trade ID.

**Say:**

> Now I'm the borrower, taking that offer. The desk checks the NAV, the haircut, and issuer authorization. It pulls one
> hundred two thousand T-bills and sends one hundred thousand test dollars in one transaction.

**On screen:** dialog "Open a repo", principal 100000, collateral required **102,000 TBILL**, collateral value
**102,000 TUSDC**, interest at maturity **102.0833333 TUSDC**, total repayment **100,102.0833333 TUSDC**. Then the
new trade opens.

---

### Scene 4 · 1:07–1:23 · The position

**Window:** B, on the new trade.

**Do:** Show the header and the six stat cards. Move the mouse to the ratio and the event timeline at the bottom.
Point at the single `Repo opened atomically` event and its transaction hash. Do not open the explorer; the Verify
page is the proof beat later.

**Say:**

> That's the new repo: one hash, two transfers. Collateral, interest, and the ratio are read from the contract's
> quote. Interest is actual over three-sixty, with a one-day minimum.

**On screen:** status **Open**, principal **100,000 TUSDC**, accrued interest **14.5833333 TUSDC**, debt
**100,014.5833333 TUSDC**, collateral **102,000 TBILL**, collateral value **102,000 TUSDC**, collateral ratio
**101.98%** with "Healthy". Timeline has one tx hash.

---

### Scene 5 · 1:23–1:57 · Issuer console and the NAV drop

**Window:** L (lender).

**Do:**

1. Click **Issuer console** in the sidebar. Show the stats strip (Flags **11**, Authorized count) and the flags card.
   Point at the authorization table: Demo lender, Demo borrower, Demo desk treasury, Apstar desk.
2. Do **not** click Publish or the authorization toggles. They are previews in this build.
3. Switch to the terminal (already in the repo root, with env loaded). Run the NAV command below. Wait for it to
   finish, then run `pnpm indexer:once`.
4. Switch back to window L. Click **Blotter**, then the new trade. Show the new ratio and NAV.

**Terminal command (NAV 0.9700):**

```bash
stellar -q contract invoke \
  --id CBZ5X6LDTW7B25MSITGWTNRQRPJX4MCBK2B7LSTM7NEY7TGZVNB6UEPW \
  --source apstar-issuer --network testnet -- \
  set_price \
  --admin GAQYZ62VU57MMWNVBXZMBXPRS6VPPE7SPTGT6F4DWYYSPDNRGZOMMZ4B \
  --asset '{"Other":"TBILL"}' \
  --price 97000000000000 \
  --timestamp "$(date +%s)"

pnpm indexer:once
```

**Say:**

> This is the issuer console. T-bills have Stellar's real issuer flags: auth required, revocable, clawback. The desk
> reads them from the token. Issuer writes need the issuer key, so I'll publish from the terminal. NAV drops to zero
> point nine seven.

**On screen:** Flags 11, the three AUTH flags lit, authorization table. After the refresh: NAV **0.9700**, collateral
value **98,940 TUSDC**, ratio **98.92%**, sub-label "Below 101% requirement", and the position health bar shows
**2,138.89 TBILL short** (the dialog later shows the full **2,138.8960482**).

---

### Scene 6 · 1:57–2:16 · Margin call

**Window:** L, on the new trade (ratio 98.92%).

**Do:**

1. Click **Margin call**.
2. Show the dialog "Call for more collateral": the ratio, the 101.00% requirement, and the 1-hour deadline.
3. Click **Simulate & sign** → approve in the wallet.
4. Wait for **"Margin call confirmed"**. Do not navigate; the next scene refreshes in the borrower window.

**Say:**

> At ninety-eight point nine two percent, it's under the one-oh-one line. The lender calls margin. That starts a
> one-hour deadline.

**On screen:** margin call dialog, wallet approval, confirmed toast.

---

### Scene 7 · 2:16–2:35 · Top up

**Window:** B (borrower).

**Do:**

1. Click **Blotter**, then the new trade. The status chip now says **Margin called**; the top-up action is enabled.
2. Click **Top up collateral**. The input is pre-filled from the contract.
3. Show the prefilled value and "Required to reach 101%: 2,138.8960482 TBILL".
4. Click **Simulate & sign** → approve in the wallet.
5. Wait for **"Top up collateral confirmed"**.
6. Click **Blotter**, then the new trade again. Show the ratio back at **101.00%** and status **Open**.

**Say:**

> The contract pre-fills the exact top-up: two thousand one hundred thirty-eight point nine T-bills. The ratio is
> back to one-oh-one.

**On screen:** pre-filled top-up **2138.8960482**, new ratio estimate **101.00%**. After refresh: collateral
**104,138.8960 TBILL** on the stat card, ratio **101.00%**, status **Open**.

---

### Scene 8 · 2:35–2:54 · Close early

**Window:** B, on the new trade.

**Do:**

1. Click **Close repo**.
2. Show the dialog "Repay and release collateral": principal, one-day interest, fee, "You pay", and collateral
   returned.
3. Click **Simulate & sign** → approve in the wallet.
4. Wait for **"Close repo confirmed"**. Do not navigate to the closed trade; go straight to the lender window for
   the next scene.

**Say:**

> Now the borrower closes early. Repay principal plus one day of interest: one hundred thousand and fourteen point
> five eight. The fee comes out of interest. All the collateral comes back. The fund was never sold.

**On screen:** principal **100,000**, interest **14.5833333**, desk fee **1.4583333**, you pay **100,014.5833333**,
collateral returned **104,138.8960482 TBILL**. Then the confirmed toast.

---

### Scene 9 · 2:54–3:16 · Default close-out (clean cut)

**Window:** L (lender).

**Do:**

1. Click **Blotter**. Open **Repo #8** (it is matured and status **Open**). Do not click Close repo.
2. Click **Claim default**.
3. Show the dialog "Close out the default": Debt at NAV, Lender receives, Borrower excess. Pause on the numbers.
4. Click **Simulate & sign** → approve in the wallet.
5. Wait for **"Claim default confirmed"**. Do **not** open trade #8 again after this; the red banner on that page
   assumes a hold. Go straight to Verify.

**Say:**

> This repo matured unpaid. The lender claims default. The contract values the debt at NAV, pays the lender about ten
> thousand three hundred fourteen T-bills, and returns the extra to the borrower.

**On screen:** Repo #8, principal 10,000 TUSDC, matured. Claim dialog: debt at NAV about **10,004.74 TUSDC**, lender
receives about **10,314 TBILL**, borrower excess about **201 TBILL**. Confirmed toast.

**Backup:** if you need a second take, use **Repo #6** instead. Claiming a trade is one-use. Do not claim both until
you are sure you have your final take.

---

### Optional hold beat (replaces scene 9; adds ~25–30 seconds)

Use this only if your clean cut is comfortably under 3:30. It shows the compliance hold with real transactions.

**Before the claim (in window L):** run the deauthorize command, then go to **Blotter** → **Repo #8**.

```bash
stellar -q contract invoke \
  --id CDH5EF7AG4EB2GSDF7KWXAN6Y4WC755PRJJZ2REYVY2MNXHYXECMXN45 \
  --source apstar-issuer --network testnet -- \
  set_authorized \
  --id GDYYUU6ZPESM7BF7WVW6RF5KOLCFERTBWEKJ6SGTTFX7R5BHSUUS5N3M \
  --authorize false
```

**Do:** On Repo #8, click **Claim default** → show the split → **Simulate & sign** → approve. Wait for the toast.
Then click **Blotter** → **Repo #8**. The page is now **Defaulted**, with a **Compliance holds** card showing
`Hold #0 · Demo borrower` for about **201 TBILL**. Pause on the hold card.

**Say (while running the command and claiming):**

> One more. A repo matured unpaid, and this time I revoked the borrower's T-bills authorization first. The lender
> claims default. The contract values the debt at NAV and pays the lender in T-bills. The excess goes into a visible
> hold.

**Then release it:**

```bash
stellar -q contract invoke \
  --id CDH5EF7AG4EB2GSDF7KWXAN6Y4WC755PRJJZ2REYVY2MNXHYXECMXN45 \
  --source apstar-issuer --network testnet -- \
  set_authorized \
  --id GDYYUU6ZPESM7BF7WVW6RF5KOLCFERTBWEKJ6SGTTFX7R5BHSUUS5N3M \
  --authorize true

stellar -q contract invoke \
  --id CAS3GP3O4V6GO5PX33HKMIA65XETAXTTHPKXVS2IHVHXSWWO7MJYL4NO \
  --source apstar-deployer --network testnet -- \
  release_hold --trade_id 8 --index 0

pnpm indexer:once
```

**Do:** Switch to window L. Click **Issuer console** (not the trade page). Show **Demo borrower — Authorized** and
**Holds 0 / No pending deliveries**.

**Say:**

> Re-authorize the borrower, and anyone can release it. Holds are zero, and the borrower is authorized again.

**Notes:**

- `release_hold` is permissionless. The deployer key is just a funded testnet account; say "anyone can release it".
- The hold is index `0` on trade #8 (or trade #6 if you use the backup; change `--trade_id`).
- If the issuer page still shows the old hold count, run `pnpm indexer:once` again and click **Blotter** →
  **Issuer console**.
- If you stop after the claim and do not release, use the cleanup commands in section 6.

---

### Scene 10 · 3:16–3:32 · Verify and close

**Window:** L (or any window).

**Do:** Click **Verify** in the sidebar. Wait for the green banner and the contract rows. Let the page sit. Add the
end card in editing over the last second if you want.

**Say:**

> The verify page re-reads sixty-three recorded transactions from RPC and both wasm hashes. All green. Sixty-eight
> contract tests in the repo. Testnet, unaudited, demo instruments. Code and evidence are public.

**On screen:** "63/63 evidence checks passed", "Wasm matches", both contract rows Match, evidence list. Do not claim
that the new transactions from this video are included in the 63; they are real on testnet, but the evidence file is
updated separately.

**End card (editing):** `apstar.vercel.app · github.com/Marvy247/Apstar`

---

## 4. If something goes wrong

| Problem | What to do on camera | Never |
| --- | --- | --- |
| Wallet popup does not appear | Wait 3 seconds, check the extension is unlocked and on testnet, click the button once more. If it still fails, cut and retake. | Claim it worked |
| Wrong account connected | Use the address menu → Disconnect, connect the right profile. If it keeps happening, switch to the other window. | Sign with the wrong role |
| New offer or trade is not in the list | Run `pnpm indexer:once` in the terminal, then click Blotter and back. If the browser sync was rate-limited, wait a moment. | Press reload and lose the wallet connection |
| "NAV is stale" or margin/top-up is disabled | Publish a fresh NAV from the terminal, run `pnpm indexer:once`, then click Blotter and back to the trade. | Skip the staleness guard |
| Ratio did not change after the NAV update | Run `pnpm indexer:once`, click Blotter, reopen the trade. Confirm the issuer page shows 0.9700. | Say 98.92% over a 101.98% screen |
| A wallet action failed | Read the toast. Most failures are wrong role, low balance, or stale NAV. Fix it, retry once. | Continue with a fake success |
| Claim default failed on #8 | Use **#6** on the next take. Check that the NAV is fresh (the claim needs it). | Retry repeatedly on the same take |
| You claimed #8 but need another take | Use **#6**. If you need more than two takes, stop and create a fresh matured trade before recording again. | Claim #6 in a take you will delete |
| You ran long | Cut the optional hold beat first, then scene 4. Keep the atomic open, the NAV shock/top-up, the close, the default split and Verify. | Rush the numbers |

A confirmed failure toast is not a disaster. If the take is otherwise good, you can pause, say "let me try that
again", fix it, and continue. Viewers trust a real retry more than a jump cut that hides a failure.

---

## 5. Editing and upload

- Cut dead air after clicks and during wallet confirmation. Keep a beat before and after every dialog so the viewer
  can read it.
- Optional 105–110% punch-ins on:
  - Open dialog: **102,000 TBILL** and **100,000 TUSDC**.
  - NAV shock: **98.92%** and **2,138.8960482**.
  - Close dialog: **100,014.5833333** and **104,138.8960482**.
  - Claim dialog: the lender/excess split.
  - Verify: **63/63** and **Wasm matches**.
- Keep voice natural. No background music, or very low. No whooshes, no loud transitions.
- Export 1080p MP4, H.264, clear mono/stereo voice. Check the first and last 5 seconds.
- Upload as unlisted (YouTube or similar), then paste the link into both places marked `[PASTE VIDEO LINK]` in
  [`17-dorahacks-submission.md`](17-dorahacks-submission.md).
- Tick the indexer again after recording. Confirm `/api/health` has `"fresh":true`, and `/api/verify` is 63/63 + 2/2,
  before you submit on DoraHacks.

---

## 6. After recording / cleanup

If you started the hold beat and stopped before releasing, restore the borrower first, then release the hold:

```bash
# 1) Restore the borrower's TBILL authorization
stellar -q contract invoke \
  --id CDH5EF7AG4EB2GSDF7KWXAN6Y4WC755PRJJZ2REYVY2MNXHYXECMXN45 \
  --source apstar-issuer --network testnet -- \
  set_authorized \
  --id GDYYUU6ZPESM7BF7WVW6RF5KOLCFERTBWEKJ6SGTTFX7R5BHSUUS5N3M \
  --authorize true

# 2) Release the hold on trade #8 (or #6 if you used the backup)
stellar -q contract invoke \
  --id CAS3GP3O4V6GO5PX33HKMIA65XETAXTTHPKXVS2IHVHXSWWO7MJYL4NO \
  --source apstar-deployer --network testnet -- \
  release_hold --trade_id 8 --index 0

pnpm indexer:once
```

If you stopped after deauthorizing the borrower but before claiming, just run step 1 above and tick the indexer.

Before submission:

```bash
pnpm indexer:once
curl -s https://apstar.vercel.app/api/health
curl -s https://apstar.vercel.app/api/verify
```

Expected: `"ok":true`, `"fresh":true`, and 63/63 transactions + 2/2 wasm hashes. The new transactions from the video
are real on testnet, but they are not added to `evidence/evidence.json` by recording. If you want them on `/verify`,
record their hashes and update the evidence file, then redeploy; otherwise leave the 63 and do not claim more.

---

## 7. Say this, not that

| Say | Do not say |
| --- | --- |
| "Live on Stellar testnet." | "Live on mainnet", "production ready" |
| "TUSDC, a test dollar." / "T-bills, a demo instrument." | "real USDC", "real T-bills", "real fund" |
| "Contracts are unaudited." | "audited", "safe", "risk-free", "guaranteed" |
| "The issuer signs with its key in the terminal." | "The issuer console publishes on-chain" (the buttons are previews) |
| "The verify page re-reads 63 recorded transactions." | "Every transaction in this video is on the verify page" |
| "About ten thousand three hundred fourteen T-bills." (trade #8) | Reading a fixed claim number that does not match the ticking debt |
| "This is a testnet build." | "SEC-compliant", "bank-grade", "institutional production" |

Short, plain, and specific beats polished and vague. Show the real numbers. The chain does the rest.

---

## Appendix · Narration only (teleprompter)

Clean cut, about 340 words (roughly 2:25 of speech at 140 wpm; the rest is screen actions).

1. Fund holders sit on billions of dollars of tokenized Treasuries on Stellar. Almost none of it works in DeFi. If you
   need cash, you redeem, wait a day, and lose the yield. Apstar is a repo desk: borrow against those fund shares and
   keep the yield.
2. This is the live testnet desk. Lenders post cash at a fixed rate and term. I'll post one hundred thousand test
   dollars at five point two five percent for seven days, with a two percent haircut. Signing escrows the cash in the
   contract.
3. Now I'm the borrower, taking that offer. The desk checks the NAV, the haircut, and issuer authorization. It pulls
   one hundred two thousand T-bills and sends one hundred thousand test dollars in one transaction.
4. That's the new repo: one hash, two transfers. Collateral, interest, and the ratio are read from the contract's
   quote. Interest is actual over three-sixty, with a one-day minimum.
5. This is the issuer console. T-bills have Stellar's real issuer flags: auth required, revocable, clawback. The desk
   reads them from the token. Issuer writes need the issuer key, so I'll publish from the terminal. NAV drops to zero
   point nine seven.
6. At ninety-eight point nine two percent, it's under the one-oh-one line. The lender calls margin. That starts a
   one-hour deadline.
7. The contract pre-fills the exact top-up: two thousand one hundred thirty-eight point nine T-bills. The ratio is back
   to one-oh-one.
8. Now the borrower closes early. Repay principal plus one day of interest: one hundred thousand and fourteen point
   five eight. The fee comes out of interest. All the collateral comes back. The fund was never sold.
9. This repo matured unpaid. The lender claims default. The contract values the debt at NAV, pays the lender about ten
   thousand three hundred fourteen T-bills, and returns the extra to the borrower.
10. The verify page re-reads sixty-three recorded transactions from RPC and both wasm hashes. All green. Sixty-eight
    contract tests in the repo. Testnet, unaudited, demo instruments. Code and evidence are public.

Optional hold beat, in place of line 9:

- One more. A repo matured unpaid, and this time I revoked the borrower's T-bills authorization first. The lender
  claims default. The contract values the debt at NAV and pays the lender in T-bills. The excess goes into a visible
  hold.
- Re-authorize the borrower, and anyone can release it. Holds are zero, and the borrower is authorized again.

End card: `apstar.vercel.app · github.com/Marvy247/Apstar`
