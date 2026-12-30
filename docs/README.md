# Apstar implementation documentation

This directory is the **single source of truth** for building Apstar. It replaces ad-hoc planning: if code and docs
disagree, either the code is wrong or the doc must be corrected in the same pull request.

- Research base: `stellar-hackathon-project-research/` (ecosystem matrix, competition database, concept scoring,
  original delivery plan) and `dashboard/public/snapshot/` (research API snapshots).
- Product name: **Apstar** (formerly *Apogee Repo*). See `00-product-vision.md §1`.
- Deadline: **2026-12-29 20:00 UTC**; internal submission target **17:00 UTC**.

---

## Reading order

### If you are building (human or agent)

1. [`14-build-playbook.md`](14-build-playbook.md) — pick the first unblocked task card.
2. [`02-repo-mechanics.md`](02-repo-mechanics.md) — constants, math, lifecycle. Never improvise these.
3. The area spec: [`03`](03-desk-contract-spec.md) desk, [`04`](04-oracle-contract-spec.md) oracle,
   [`05`](05-test-assets-and-issuer.md) assets, [`06`](06-backend-api-indexer.md) backend,
   [`07`](07-frontend-spec.md) frontend, [`08`](08-design-system.md) design.
4. [`09-testing-and-qa.md`](09-testing-and-qa.md) before claiming anything works.

### If you are judging or reviewing

1. [`00-product-vision.md`](00-product-vision.md) — what and why, in five minutes.
2. [`01-architecture.md`](01-architecture.md) — how it fits together and where trust sits.
3. [`11-demo-and-submission.md`](11-demo-and-submission.md) — the demo script and reproduction steps.
4. [`15-glossary-and-references.md`](15-glossary-and-references.md) — sourcing for every market claim.

### If you are presenting / writing the BUIDL

[`18-demo-recording-script.md`](18-demo-recording-script.md) is the current recording script. [`11-demo-and-submission.md`](11-demo-and-submission.md)
contains the DoraHacks copy, the screenshot list and the final checklist (its old shot list/narration is superseded by
18). [`00`](00-product-vision.md) has the narrative and the competitive comparison.

---

## Document map

| # | File | Owns | Status |
| --- | --- | --- | --- |
| — | [`README.md`](README.md) | index, conventions, definition of done | ✅ |
| 00 | [`00-product-vision.md`](00-product-vision.md) | problem, market, personas, positioning, naming, non-goals, metrics, business model | ✅ |
| 01 | [`01-architecture.md`](01-architecture.md) | system diagram, components, trust boundaries, repo layout, stack, environments, sequences | ✅ |
| 02 | [`02-repo-mechanics.md`](02-repo-mechanics.md) | repo primer, glossary core, state machines, math, units, constants, errors, events | ✅ |
| 03 | [`03-desk-contract-spec.md`](03-desk-contract-spec.md) | `apstar_desk` storage, API, pseudocode, invariants, Rust skeleton | ✅ |
| 04 | [`04-oracle-contract-spec.md`](04-oracle-contract-spec.md) | `apstar_oracle` SEP-40 interface, history, staleness, adapters | ✅ |
| 05 | [`05-test-assets-and-issuer.md`](05-test-assets-and-issuer.md) | tTBILL/tTUSDC, SAC flags, issuer console, mock collateral | ✅ |
| 06 | [`06-backend-api-indexer.md`](06-backend-api-indexer.md) | event indexer, DDL, API contracts, cron, verify service | ✅ |
| 07 | [`07-frontend-spec.md`](07-frontend-spec.md) | routes, screen specs, components, wallet pipeline, states, copy keys | ✅ |
| 08 | [`08-design-system.md`](08-design-system.md) | brand, logo, tokens, type, layout, components, motion, data viz, voice | ✅ |
| 09 | [`09-testing-and-qa.md`](09-testing-and-qa.md) | test matrix (30+ Rust), fixtures, e2e, CI, QA passes | ✅ |
| 10 | [`10-deployment-runbook.md`](10-deployment-runbook.md) | toolchain pins, deploy commands, bindings, Vercel, evidence, rollback | ✅ |
| 11 | [`11-demo-and-submission.md`](11-demo-and-submission.md) | demo script, screenshots, BUIDL copy, judge guide, checklist | ✅ |
| 12 | [`12-delivery-plan.md`](12-delivery-plan.md) | hour-by-hour plan, epics, cut list, risks, freeze points | ✅ |
| 13 | [`13-security-and-compliance.md`](13-security-and-compliance.md) | threat model, auth matrix, admin powers, regulatory posture, disclosure | ✅ |
| 14 | [`14-build-playbook.md`](14-build-playbook.md) | ordered AP-### task cards with commands and acceptance criteria | ✅ |
| 15 | [`15-glossary-and-references.md`](15-glossary-and-references.md) | glossary, verified facts, sources, unverified items | ✅ |
| 16 | [`16-implementation-status.md`](16-implementation-status.md) | built vs simulated, fixture-mode data flow, chain seam | ✅ |
| 17 | [`17-dorahacks-submission.md`](17-dorahacks-submission.md) | paste-ready DoraHacks build submission (fields, description, checklist) | ✅ |
| 18 | [`18-demo-recording-script.md`](18-demo-recording-script.md) | demo video recording script: setup, exact commands, scene-by-scene narration, numbers, fallbacks | ✅ |

---

## Conventions used in these docs

**Requirement keywords.** **MUST** = required for a valid submission. **SHOULD** = required unless explicitly cut in
`12-delivery-plan.md`. **MAY** = optional / P2.

**Task IDs.** `AP-###` are atomic work cards in `14-build-playbook.md`. Epics are `EP-01…EP-12` in
`12-delivery-plan.md`. Every acceptance criterion is testable; vague language ("nice UI") is a bug in the doc.

**Placeholders.** Real addresses never appear in docs. Use:

| Placeholder | Meaning |
| --- | --- |
| `<DESK_ID>` | `apstar_desk` contract address |
| `<ORACLE_ID>` | `apstar_oracle` contract address |
| `<TBILL_SAC>` | collateral token SAC address |
| `<TUSDC_SAC>` | cash token SAC address |
| `<ISSUER_G>` / `<ISSUER_S>` | TBILL issuer (demo transfer agent) public / secret key (secret never committed) |
| `<CASH_ISSUER_G>` / `<CASH_ISSUER_S>` | TUSDC issuer (demo treasury) public / secret key |
| `<WASM_HASH>` | uploaded wasm hash |
| `<TX_HASH>` | a transaction hash recorded in `evidence/evidence.json` |

**Status legend.** ✅ spec frozen · 🟡 draft · ⏳ implementation pending · 🚧 in progress · 🧪 awaiting verification.

**Numbers and units.** Amounts are integer base units. Cash and collateral use **7 decimals** (Stellar classic);
NAV uses **14 decimals** (SEP-40 convention). Rates and haircuts are **basis points** (1 bp = 0.01%). Time is Unix
seconds (UTC). All math is specified in `02-repo-mechanics.md`; do not re-derive it in code.

**Mermaid diagrams.** GitHub renders them; keep them small enough to read on a laptop.

---

## Definition of done (project level)

The project is submission-ready only when **all** are true:

- [ ] `apstar_desk` and `apstar_oracle` deployed to testnet in the submission window; IDs in
      `deployments/testnet.json` and README.
- [ ] `cargo test --workspace` ≥ **30 tests**, all passing; `cargo clippy -- -D warnings` clean.
- [ ] Full lifecycle demonstrated on-chain: authorize → NAV → post offer → atomic open → NAV shock → margin call →
      top-up → close → default close-out → hold release (see `11-demo-and-submission.md`).
- [ ] Every demo action has a tx hash in `evidence/evidence.json`; `pnpm verify` re-checks them via Soroban RPC.
- [ ] Web app live (Vercel) with labelled demo roles; `pnpm build` clean; wallet connect + sign works in Chrome with Varial
      (formerly Freighter).
- [ ] API has zod validation, rate limiting, no secrets, and returns correct data after a fresh indexer run.
- [ ] README contains: problem, architecture, contract IDs, wasm hash, reproducible build command, 3-command run,
      rubric mapping, limitations.
- [ ] Demo video ≤ 4 minutes, uploaded and linked.
- [ ] DoraHacks BUIDL submitted before 2026-12-29 17:00 UTC.

If any box is unchecked, the docs are not done — regardless of how good the UI looks.

---

## How these docs were derived

Everything here is grounded in the research repository:

| Research artefact | Used for |
| --- | --- |
| `seed-data.ts → ideaSeeds[0]` ("Apogee Repo", 78/100, verdict *winner*) | Core product concept, features, scope split P0/P1/P2 |
| `winner/page.tsx` | Contract API, storage design, flows, judging checklist, weaknesses |
| `submissionSeeds` (35 inspected repos + incumbents) | Competitive matrix and differentiation claims |
| `ecosystemSeeds` (Protocols 25–30, SAC, SEP-40, x402/MPP, CCTP, RWA) | Technical feasibility and exact Stellar primitives |
| `taskSeeds` (24 tasks, 4.5 days) | Delivery plan structure, expanded into `12` and `14` |
| `sourceSeeds` (35 sources) | References, with verification dates and caveats |
| Live verification on 2026-12-25 | SEP-40 interface, SAC `authorized`/flags, testutils `IssuerFlags`, npm versions |

Facts that could not be verified are marked **UNVERIFIED** in `15-glossary-and-references.md` and must be re-checked
before being repeated in the submission text or the video.
