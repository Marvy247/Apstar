# AGENTS.md — instructions for AI coding agents and human builders

This repository is **Apstar**, a Soroban term-repo desk for tokenized Treasuries, built for
*Stellar Hacks: Full Orbit* (submission deadline **2026-12-29 20:00 UTC**, target 17:00 UTC).

The full implementation specification lives in [`docs/`](docs/README.md). This file is the short, binding contract for
how to work in the repo. If anything here conflicts with a doc, the doc wins for product detail; **this file wins for
process and safety**.

---

## 1. Read before you write

In order:

1. `docs/README.md` (index + definition of done)
2. `docs/14-build-playbook.md` (the ordered task cards — pick the first unblocked card)
3. `docs/02-repo-mechanics.md` (math, constants, state machines — do not improvise these)
4. The spec for the area you are touching (`03` contracts, `06` backend, `07` frontend, `08` design)

`stellar-hackathon-project-research/` and `dashboard/` are **inputs**, not deliverables. The research app is the
evidence base; the dashboard is a UI/design reference. Do not refactor, delete or "clean up" them unless a task card
explicitly says so.

---

## 2. Non-negotiable product invariants

Violating any of these breaks the pitch, the demo, or the judging criteria:

1. **Atomic DvP.** `open` moves collateral in and cash out in the *same* invocation. Never split it into two user
   transactions.
2. **No 24/7 price dependency.** NAV is read only at open, margin evaluation, roll and close-out, always with a
   staleness guard. Never add a per-block price check or a liquidation bot.
3. **Issuer controls are the compliance layer.** Read authorization from the collateral token
   (`authorized(addr)`), never from a local allowlist alone. If a counterparty is deauthorized, assets go to a
   **compliance hold**, not to a revert that traps funds forever.
4. **No server-side signing keys.** The indexer reads only. Issuer, lender and borrower sign in their own wallets.
   Scripts may use secrets from `.env.local` (git-ignored) for demo/e2e only.
5. **Every claim is verifiable.** Any behaviour shown in the demo must have a tx hash in `evidence/evidence.json` and
   pass `pnpm verify`.
6. **Labelled mocks.** Test assets are named `TBILL` / `TUSDC` and described as test instruments in UI, README and
   video. Never imply real USDC or a real fund.
7. **Checked math only.** No unchecked `+ - * /` on amounts. Use the `mul_div` helpers in `docs/03`, `i128`, and the
   typed `Error` enum.

---

## 3. Commands (once scaffolding exists)

```bash
# Contracts
cargo test --workspace                 # unit + integration tests
cargo clippy --workspace -- -D warnings
stellar contract build                 # wasm32v1-none artifacts

# Web
pnpm install
pnpm dev                               # local web app
pnpm test                              # vitest
pnpm e2e                               # playwright smoke
pnpm verify                            # re-check evidence tx hashes via RPC

# Deploy / evidence
./scripts/deploy-testnet.sh
./scripts/run-demo.sh                  # full scripted lifecycle, writes evidence
```

If a command in a task card does not exist yet, **create it as part of that task** — do not silently skip it.

---

## 4. Working rules

- **One task card at a time.** Work AP-### in order unless it is explicitly marked parallel-safe. Update the
  checkbox and add a one-line note (date, commit, tx hash if applicable).
- **Small commits**, conventional style: `feat(desk): atomic open with SEP-40 haircut`, `fix(api): clamp limit`,
  `docs: ...`, `test(desk): auth-required collateral path`, `chore: ...`.
- **No secrets in git.** `.env*` (except `.env.example`), keys, seed phrases, `deployments/*.local.json`.
- **Never invent addresses or hashes.** Placeholders look like `<DESK_ID>`; real values come from
  `deployments/testnet.json` or `evidence/evidence.json` only.
- **Do not weaken a test to make it pass.** If a spec is wrong, fix the spec in `docs/` in the same commit and note it
  in the task card.
- **Keep the demo path green.** At the end of every work session, `cargo test`, `pnpm typecheck`, `pnpm build` must
  pass, and the deployed demo flow must still work. A broken demo beats extra features: never leave `main` red.
- **Respect the cut list** in `docs/12-delivery-plan.md`. If behind schedule, cut P2 → P1 in the documented order
  rather than starting new scope.

---

## 5. Definition of done for any task

A task is done only when all of these are true:

- [ ] Implementation matches the relevant spec doc (or the doc was updated in the same commit).
- [ ] Tests cover the happy path **and** the failure path named in the card (`cargo test` / `vitest`).
- [ ] `cargo clippy -D warnings`, `pnpm typecheck`, `pnpm lint`, `pnpm build` pass.
- [ ] If it touches chain state: a testnet tx hash exists and is appended to `evidence/evidence.json`.
- [ ] If it changes UI: screenshot or short capture added to `evidence/screens/` and the screen's empty/loading/error
      states exist.
- [ ] The playbook checkbox is ticked with a commit reference.

---

## 6. When stuck or ambiguous

1. Re-read the spec doc for that area.
2. Prefer the behaviour that protects principal and keeps the demo atomic.
3. If two docs disagree, follow `docs/02-repo-mechanics.md` for math/constants and `docs/13-security-and-compliance.md`
   for anything security-related.
4. Record the decision in the task card ("Decision: … Reason: …"), then continue. Do not block on questions during the
   hackathon window.

---

## 7. Timeboxing

The build window is short. Default bias:

| Situation | Action |
| --- | --- |
| A polish idea appears | Add it to the P2 backlog in `docs/12-delivery-plan.md`; do not build it now |
| An integration is flaky | Ship the labelled fallback, keep the code path, document the limitation |
| A refactor feels tempting | Skip it unless it blocks the current card |
| The demo breaks | Stop everything and fix it; nothing else matters |

Submit early. A submitted, working, verifiable product beats a perfect unsubmitted one.
