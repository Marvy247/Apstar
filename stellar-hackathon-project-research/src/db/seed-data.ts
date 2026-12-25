/* eslint-disable max-len */
// Research database for Stellar Hacks: Full Orbit (DoraHacks, deadline 2026-12-29 20:00 UTC).
// Everything here was compiled from live web research on 2026-12-25. Where a fact could not be
// verified it is marked as such in the notes.

export type SubmissionSeed = {
  name: string;
  category: string;
  scope: "hackathon" | "ecosystem" | "other-chain";
  summary: string;
  stellarTech: string[];
  quality: "strong" | "medium" | "weak" | "unknown";
  threat: "direct" | "adjacent" | "none";
  repoUrl?: string;
  notes?: string;
};

export const submissionSeeds: SubmissionSeed[] = [
  // ---------------- AI agents / autonomous payments ----------------
  { name: "OrbitGuard (dorithesky)", category: "AI agents", scope: "hackathon", summary: "Spend-policy vault for AI agent wallets: USD caps via Reflector SEP-40, allow-lists, rolling 24h budget, owner co-sign band. 17 contract tests, CI, verify script.", stellarTech: ["Soroban", "Reflector SEP-40", "SAC"], quality: "strong", threat: "none", repoUrl: "https://github.com/dorithesky/orbitguard", notes: "One of at least three projects named OrbitGuard. Agent spending-policy vault is the most saturated concept in the event." },
  { name: "OrbitGuard (wls723-spec)", category: "AI agents", scope: "hackathon", summary: "Soroban spending-policy vault; agent key can call only spend(); CLI/SDK/MCP tool; live dashboard.", stellarTech: ["Soroban", "SAC"], quality: "medium", threat: "none", repoUrl: "https://github.com/wls723-spec/orbitguard" },
  { name: "OrbitGuard-x402", category: "AI agents", scope: "hackathon", summary: "Agent policy vault + 3-oracle median guard + x402/MPP 402 facilitator demo in Python.", stellarTech: ["Soroban", "x402", "MPP", "oracles"], quality: "medium", threat: "none", repoUrl: "https://github.com/duongynhi000006-tech/orbitguard-x402" },
  { name: "QuasarVault", category: "AI agents", scope: "hackathon", summary: "Post-quantum (ML-DSA-65) smart treasury + muxed sub-account (W address) clearinghouse + agent spending controller on Protocol 30.", stellarTech: ["CAP-87 ML-DSA", "CAP-84 W addresses", "Soroban"], quality: "medium", threat: "none", repoUrl: "https://github.com/mrabhigyan/quasar-vault" },
  { name: "AI BORA", category: "AI agents", scope: "hackathon", summary: "x402 pattern on Stellar: agents pay providers; 70/30 split via PaymentSplitter, ProposalRegistry, AgentRegistry contracts.", stellarTech: ["x402", "Soroban", "Freighter"], quality: "medium", threat: "none", repoUrl: "https://github.com/JennyT3/AI-BORA--STELLAR" },
  { name: "stellar-transact-guardrail", category: "AI agents", scope: "hackathon", summary: "Autonomous agent trading its own treasury under native-allowance guardrails; SDEX path payments; x402 signal API; MPP spend.", stellarTech: ["SDEX path payments", "SAC allowance", "x402", "MPP"], quality: "medium", threat: "none", repoUrl: "https://github.com/IDWR2016/stellar-transact-guardrail" },
  { name: "Fisc", category: "AI agents", scope: "hackathon", summary: "AI treasury agent for small companies: pays listed bills from a Soroban vault, lends idle cash on Blend testnet, guardian key; 110 verified txs incl. EVM chains.", stellarTech: ["Soroban", "Blend v2", "Circle testnet USDC"], quality: "strong", threat: "adjacent", repoUrl: "https://github.com/Ultraviolet01/Fisc", notes: "Touches 'idle cash earns' but via Blend lending, not secured financing." },
  { name: "agent-pay-hq", category: "AI agents", scope: "hackathon", summary: "Multi-agent HQ paying agents in one atomic multi-op tx; claimable-balance milestone escrow; zero backend.", stellarTech: ["Classic ops", "Claimable balances"], quality: "medium", threat: "none", repoUrl: "https://github.com/taoy1513-art/agent-pay-hq" },
  { name: "Steed", category: "AI agents", scope: "hackathon", summary: "Pay autonomous operators for provable work; Smart Account Kit passkeys; x402 mandate flows.", stellarTech: ["Smart Account Kit", "x402", "Soroban"], quality: "medium", threat: "none", repoUrl: "https://github.com/dadadave80/steed" },
  // ---------------- Escrow / freelance / invoices ----------------
  { name: "OrbitPay (shychips)", category: "Escrow", scope: "hackathon", summary: "Escrow for agent-to-service payments: job-bound intents, delivery proof, anti-ghosting claim, arbiter, agent policy caps.", stellarTech: ["Soroban", "SEP-41"], quality: "medium", threat: "none", repoUrl: "https://github.com/shychips/orbitpay" },
  { name: "OrbitPay (ATony2500)", category: "Payments", scope: "hackathon", summary: "International payments for African freelancers: USDC invoices, payment links, AI reconciliation, Soroban milestone escrow. Several stages still 'upcoming'.", stellarTech: ["USDC", "Soroban escrow"], quality: "weak", threat: "none", repoUrl: "https://github.com/ATony2500/OrbitPay" },
  { name: "orbit-escrow (Devinricho22)", category: "Escrow", scope: "hackathon", summary: "Milestone escrow with streaming release, arbiter dispute split, Freighter UI reading RPC.", stellarTech: ["Soroban", "Freighter"], quality: "medium", threat: "none", repoUrl: "https://github.com/Devinricho22/orbit-escrow" },
  { name: "orbit-escrow (putra-123-beep)", category: "Escrow", scope: "hackathon", summary: "Milestone escrow using only native claimable balances with time predicates; no contract.", stellarTech: ["Claimable balances"], quality: "medium", threat: "none", repoUrl: "https://github.com/putra-123-beep/orbit-escrow" },
  { name: "stellar-orbit-escrow (Sungkono12)", category: "Escrow", scope: "hackathon", summary: "Client/freelancer/arbiter escrow with bps split; testnet dashboard.", stellarTech: ["Soroban"], quality: "medium", threat: "none", repoUrl: "https://github.com/Sungkono12/stellar-orbit-escrow" },
  { name: "InvoiceShield", category: "Invoice finance", scope: "hackathon", summary: "Deterministic risk gate (ACCEPT/HAIRCUT/CONVERT/REJECT) in front of invoice escrow; double-financing guard by invoice hash.", stellarTech: ["Soroban", "Claimable balances", "Horizon"], quality: "medium", threat: "none", repoUrl: "https://github.com/zhulan1011-stack/invoiceshield" },
  { name: "paid-to-run", category: "Escrow", scope: "hackathon", summary: "Software licensing that follows payment: contract answers Active/Grace/ReadOnly per module; HTTP 402 gateway.", stellarTech: ["Soroban", "x402-style 402"], quality: "medium", threat: "none", repoUrl: "https://github.com/BhrunoLoth/paid-to-run" },
  // ---------------- Recurring payments / payroll ----------------
  { name: "OrbitPay (vanmuse)", category: "Subscriptions", scope: "hackathon", summary: "Prepaid recurring payments: subscriber escrows N periods, merchant pulls one period per schedule, instant refunds on cancel.", stellarTech: ["Soroban", "SAC"], quality: "medium", threat: "none", repoUrl: "https://github.com/vanmuse/orbitpay" },
  { name: "Berth", category: "Subscriptions", scope: "hackathon", summary: "Subscriptions binding both sides: plan contract owns merchant account, signed spending ceiling, undo last charge, passkey subscriber, mainnet deployment.", stellarTech: ["Soroban", "Custom accounts", "Passkeys", "Circle test USDC"], quality: "strong", threat: "none", repoUrl: "https://github.com/Androlic1/berth" },
  { name: "stellar-paystream", category: "Subscriptions", scope: "hackathon", summary: "Scheduled payments with on-chain caps and permissionless keeper.", stellarTech: ["Soroban"], quality: "medium", threat: "none", repoUrl: "https://github.com/Thabiiey411beta/stellar-paystream" },
  { name: "PayFlow", category: "Payroll", scope: "hackathon", summary: "Per-second streaming payroll contract; no UI yet.", stellarTech: ["Soroban"], quality: "weak", threat: "none", repoUrl: "https://github.com/cunong05/payflow" },
  { name: "PensionRail", category: "Payroll", scope: "hackathon", summary: "Portable micro-pension that splits a slice of every payment into a vault; Reflector FX; 26 contract tests + Playwright.", stellarTech: ["Soroban", "Reflector"], quality: "strong", threat: "none", repoUrl: "https://github.com/Abbagigo13/pension-rail" },
  { name: "ArisanChain", category: "Savings", scope: "hackathon", summary: "On-chain ROSCA (arisan) with the contract as treasurer.", stellarTech: ["Soroban", "XLM SAC"], quality: "medium", threat: "none", repoUrl: "https://github.com/bangfadli121-arch/arisanchain" },
  // ---------------- RWA / collateral / oracles ----------------
  { name: "Haircut", category: "RWA", scope: "hackathon", summary: "Staked, disputable, liquidation-adjusted risk oracle for tokenized assets; LLM-written memos; demo pool reads attestations. 30 contract tests, CI.", stellarTech: ["Soroban", "SAC", "Postgres"], quality: "strong", threat: "adjacent", repoUrl: "https://github.com/PhiBao/haircut-stellar", notes: "Strongest RWA entry found. Solves valuation, not financing. A repo desk could consume Haircut-style attestations as a haircut input." },
  { name: "Beacon", category: "RWA", scope: "hackathon", summary: "Borrow against RWA via private Blend pool; passkey smart account with fee sponsorship; on-chain dual-oracle (Reflector+RedStone) spread guard; capped agent delegation via OZ SpendingLimitPolicy.", stellarTech: ["Smart Account Kit", "Blend v2", "Reflector", "RedStone", "OZ policies"], quality: "strong", threat: "adjacent", repoUrl: "https://github.com/Chizihn/beacon", notes: "Pooled lending with liquidations - different financing primitive from term repo." },
  { name: "Mercury", category: "RWA", scope: "hackathon", summary: "Credit ratings for Stellar lending markets + collateral desk lending USDC against USDY/deJAAA/CETES up to grade-based LTV; liquidation at 3% discount.", stellarTech: ["Soroban", "Blend v2", "Templar registry", "Smart Account Kit"], quality: "strong", threat: "adjacent", repoUrl: "https://github.com/Imdavid21/Mercury", notes: "Pooled, liquidation-based. No fixed term, no bilateral pricing, no title-transfer close leg." },
  { name: "Navline", category: "RWA", scope: "hackathon", summary: "31 isolated Blend v2 pools for tokenized stocks/gold/T-bill fund; NAV oracle with decay/jump guard that keeps prices usable while markets are closed; mock NVTB with AUTH_REQUIRED/clawback.", stellarTech: ["Blend v2", "SEP-40 oracle", "SAC flags"], quality: "strong", threat: "adjacent", repoUrl: "https://github.com/galaxygaming9999-hub/navline", notes: "Confirms judges will accept labelled mock fund tokens with real issuer flags." },
  { name: "Weakest Signer", category: "Infrastructure", scope: "hackathon", summary: "Traces mint/freeze/clawback authority of Stellar assets down to keys; ML-DSA-signed verdicts verified by Soroban PQ host function.", stellarTech: ["CAP-87 ML-DSA", "SAC admin"], quality: "strong", threat: "none", repoUrl: "https://github.com/RaceeyXo/weakest-signer" },
  { name: "OrbitScope", category: "Infrastructure", scope: "hackathon", summary: "Asset due-diligence agent: issuer control vs exit liquidity scores, impersonation scan (598 'USDC' issuers), MCP tool.", stellarTech: ["Horizon", "SDEX", "MCP"], quality: "medium", threat: "none", repoUrl: "https://github.com/BangkitNovendy11/orbitscope" },
  // ---------------- Privacy / ZK / PQ ----------------
  { name: "Swiftlet", category: "Privacy/ZK", scope: "hackathon", summary: "ZK proof of recurring remittance income for lenders; Poseidon commitments; honest about public inputs.", stellarTech: ["Poseidon (CAP-75)", "BN254", "Soroban"], quality: "medium", threat: "none", repoUrl: "https://github.com/Haseo97/swiftlet" },
  { name: "BellVault", category: "Infrastructure", scope: "hackathon", summary: "Invoice deposit addresses via CAP-84 W addresses + ML-DSA-44 release/refund/key-rotation; live Vercel sandbox.", stellarTech: ["CAP-84 W addresses", "CAP-87 ML-DSA", "SAC"], quality: "strong", threat: "none", repoUrl: "https://github.com/emmyanzx/bellvault" },
  // ---------------- Ecosystem incumbents ----------------
  { name: "Blend Protocol", category: "RWA", scope: "ecosystem", summary: "Stellar's largest lending protocol (~$127M TVL). Pooled, over-collateralized, liquidation-driven. RWA-accepting pools hold only ~$2M.", stellarTech: ["Soroban"], quality: "strong", threat: "adjacent", notes: "Rejects prices older than 24h -> freezes RWA pools on weekends. Repo avoids continuous pricing." },
  { name: "Templar Protocol", category: "RWA", scope: "ecosystem", summary: "Lending against deJAAA, deJTRSY, CETES, USTRY using RedStone feeds; ~$8.4M TVL on Stellar.", stellarTech: ["Soroban", "RedStone SEP-40"], quality: "strong", threat: "adjacent" },
  { name: "Ondo Nexus", category: "RWA", scope: "other-chain", summary: "24/7 redemption of tokenized Treasuries into stablecoins across issuers (Ethereum-centric).", stellarTech: [], quality: "strong", threat: "adjacent", notes: "Redemption sells the position; repo keeps it. Nexus is a liquidity alternative, not a financing primitive." },
  { name: "Broadridge DLR (Canton)", category: "RWA", scope: "other-chain", summary: "World's largest tokenized repo platform: ~$359B/day, $7.5T/month (Sept 2026). Private/permissioned ledger embedded in bank workflows; G7 collateral added Sept 2026.", stellarTech: [], quality: "strong", threat: "adjacent", notes: "Proves the market. Inaccessible to non-bank treasuries, fintechs, anchors and crypto-native funds holding public-chain RWAs." },
  { name: "J.P. Morgan Kinexys TCN", category: "RWA", scope: "other-chain", summary: "Tokenized Collateral Network: intraday repo and MMF collateral transfer for institutional clients.", stellarTech: [], quality: "strong", threat: "adjacent" },
  { name: "Flux Finance (Ondo)", category: "RWA", scope: "other-chain", summary: "Permissioned pooled lending against OUSG on Ethereum.", stellarTech: [], quality: "medium", threat: "adjacent" },
  { name: "Remura confidential USDC", category: "Privacy/ZK", scope: "ecosystem", summary: "Gated mainnet pilot of OpenZeppelin confidential token contracts (Dec 11 2026) using Nethermind UltraHonk verifier; non-ZK flavour.", stellarTech: ["Confidential tokens", "UltraHonk verifier"], quality: "strong", threat: "none" },
  { name: "Reflector", category: "Oracles", scope: "ecosystem", summary: "Stellar-native SEP-40 oracle (CEX/DEX, fiat FX feeds) on testnet and mainnet.", stellarTech: ["SEP-40"], quality: "strong", threat: "none" },
  { name: "RedStone on Stellar", category: "Oracles", scope: "ecosystem", summary: "47-55 feeds incl. USDY, BENJI, deJTRSY, deJAAA, CETES, USTRY, TESOURO, XAUm; 18+ SEP-40 compliant on mainnet.", stellarTech: ["SEP-40"], quality: "strong", threat: "none" },
];

export type EcosystemSeed = {
  area: string;
  name: string;
  whatItDoes: string;
  maturity: "mainnet" | "testnet" | "preview" | "experimental";
  availability: string;
  buildWith: string;
  limitations: string;
  opportunity: string;
  sourceUrl?: string;
};

export const ecosystemSeeds: EcosystemSeed[] = [
  { area: "Protocol 2026", name: "X-Ray (Protocol 25, Jan 22 2026)", whatItDoes: "CAP-74 BN254 host functions and CAP-75 Poseidon/Poseidon2 hashes: native ZK primitives.", maturity: "mainnet", availability: "Mainnet + testnet", buildWith: "Groth16 verifiers (Circom, RISC Zero stark-to-snark) and Poseidon commitments inside Soroban.", limitations: "Proof generation is off-chain and heavy; UltraHonk needs CAP-80 too.", opportunity: "Cheap on-chain verification of off-chain computation (solvency, eligibility, income proofs).", sourceUrl: "https://stellar.org/protocol-upgrades" },
  { area: "Protocol 2026", name: "Yardstick (Protocol 26, May 6 2026)", whatItDoes: "CAP-77 Quorum Freeze (validator-governed freeze of ledger keys), CAP-82 checked 256-bit math, CAP-78 precise TTL extension, CAP-80 BN254 MSM + Fr arithmetic, CAP-73 SAC can create G-account trustlines, CAP-79 muxed strkey conversions.", maturity: "mainnet", availability: "Mainnet + testnet", buildWith: "Contracts that create trustlines for recipients (payouts), ZK UltraHonk verification, overflow-safe accounting.", limitations: "Quorum Freeze is network-level incident response, not an app feature.", opportunity: "Payout contracts that onboard recipients without a separate changeTrust; precise TTL budgeting.", sourceUrl: "https://stellar.org/blog/foundation-news/yardstick-stellar-protocol-26" },
  { area: "Protocol 2026", name: "Zipper (Protocol 27, Jul 8 2026)", whatItDoes: "CAP-71 authentication delegation: a custom account can hand __check_auth to another address; address-bound credentials (SOROBAN_CREDENTIALS_ADDRESS_V2) prevent replay across accounts sharing keys.", maturity: "mainnet", availability: "Mainnet + testnet", buildWith: "Smart accounts whose signer is a contract (policy engine, DAO, parent treasury); OpenZeppelin delegated signers.", limitations: "Self-delegation and delegation loops rejected; wallets must migrate credential type eventually.", opportunity: "Corporate hierarchies: subsidiary smart accounts authenticated by a parent policy contract.", sourceUrl: "https://stellar.org/protocol-upgrades" },
  { area: "Protocol 2026", name: "Adapter (Protocol 28, Sep 16 2026)", whatItDoes: "CAP-83 consensus progresses without full tx set (5.7s -> 5s ledgers), CAP-85 externally managed contract executables (one update upgrades a fleet), CAP-86 sparse host functions for schema migration.", maturity: "mainnet", availability: "Mainnet + testnet", buildWith: "Per-customer contract instances pointing at one shared executable; migration-friendly storage.", limitations: "Trusting the executable owner = trusting the upgrader; tooling is young.", opportunity: "Factory-deployed per-deal or per-tenant contracts that upgrade atomically.", sourceUrl: "https://stellar.org/protocol-upgrades" },
  { area: "Protocol 2026", name: "Protocol 29 (Oct 1 2026)", whatItDoes: "Security-focused release fixing Stellar Core vulnerabilities; no new protocol features.", maturity: "mainnet", availability: "Mainnet + testnet", buildWith: "Nothing new.", limitations: "n/a", opportunity: "None directly; signals maturing incident process.", sourceUrl: "https://blockworks.com/api/investor-report/stellar-token-holder-report-q3-2026/pdf" },
  { area: "Protocol 2026", name: "Bell (Protocol 30, Nov 23 2026)", whatItDoes: "CAP-84 muxed contract addresses (W... = contract + 64-bit id, id surfaces in transfer events as to_muxed_id), CAP-87 ML-DSA-44/65/87 verification host functions (FIPS 204), CAP-88 millisecond ledger close times.", maturity: "mainnet", availability: "Mainnet + testnet; Rust SDK 30.x, JS SDK 17.4+, CLI 30.0.1+", buildWith: "One contract serving many customers with per-customer deposit addresses; quantum-safe custom accounts.", limitations: "W addresses cannot be storage keys; functions declared with plain Address reject W; network tx signatures remain Ed25519.", opportunity: "Per-deal/per-customer references on token transfers without memos; PQ-ready treasuries (already crowded in this hackathon).", sourceUrl: "https://stellar.org/blog/developers/introducing-bell-protocol-30-on-stellar" },
  { area: "Smart accounts", name: "Smart Account Kit (stellar/smart-account-kit v0.11.x)", whatItDoes: "TypeScript SDK over OpenZeppelin stellar-accounts: passkeys (secp256r1), Ed25519 and delegated G-address signers, context rules (Default / CallContract / CreateContract), policies (threshold, weighted, spending-limit), fee sponsorship via relayer.", maturity: "testnet", availability: "Contracts audited; SDK, relayer proxy and indexer unaudited. Works on testnet; mainnet use at own risk.", buildWith: "Passkey onboarding, scoped session keys, spending caps per contract target.", limitations: "Issue #51: signAuthEntryWithSigners refuses root 'execute' for session keys without submitting; config errors can brick accounts.", opportunity: "Institutional-style approval flows (threshold policies) and sponsored fees for RWA holders.", sourceUrl: "https://github.com/stellar/smart-account-kit" },
  { area: "Agentic payments", name: "x402 on Stellar", whatItDoes: "HTTP 402 per-request payments; client signs a Soroban auth entry for SAC transfer; OpenZeppelin-run facilitator verifies and settles with sponsored fees.", maturity: "mainnet", availability: "Facilitator: channels.openzeppelin.com/x402 (mainnet, GitHub OAuth key) and /x402/testnet (free key). Any SEP-41 asset, defaults USDC.", buildWith: "Paid APIs, MCP tools, agent-to-service payments.", limitations: "Exact scheme only; facilitator dependency; micro-amounts limited by 7-decimal USDC.", opportunity: "Heavily used by hackathon entries; low differentiation unless combined with a non-obvious vertical.", sourceUrl: "https://developers.stellar.org/docs/build/agentic-payments/x402/built-on-stellar" },
  { area: "Agentic payments", name: "MPP (Machine Payments Protocol) on Stellar", whatItDoes: "@stellar/mpp SDK: Charge intent (one SAC transfer per request, pull or push credentials, optional sponsored fees) and Session intent (one-way payment channel contract, cumulative signed commitments, settle on close).", maturity: "mainnet", availability: "Mainnet + testnet; demo at mpp.stellar.buzz.", buildWith: "Per-token LLM billing, metered data feeds, agent marketplaces.", limitations: "Channel is unidirectional; server must close to settle; ecosystem of MPP-aware clients still small.", opportunity: "Metered B2B/agent billing; also saturated in this event.", sourceUrl: "https://developers.stellar.org/docs/build/agentic-payments/mpp" },
  { area: "Privacy / ZK", name: "Confidential Tokens (OpenZeppelin + Nethermind)", whatItDoes: "Wrapper for any SEP-41 token hiding balances and amounts (Pedersen commitments on Grumpkin, Noir circuits, UltraHonk verifier); sender/receiver public; per-account auditor from a registry.", maturity: "preview", availability: "Testnet developer preview (unaudited at preview); Remura ran a gated mainnet pilot Dec 11 2026 with OZ v0.8.0 contracts.", buildWith: "Private payroll, grant disbursement, inter-bank settlement amounts.", limitations: "Current verifier is the NON-ZK UltraHonk flavour (no witness hiding guarantee); both parties must register; proving in browser is heavy.", opportunity: "Real but risky for a 4-day build; several teams likely shipped 'private payroll'.", sourceUrl: "https://developers.stellar.org/docs/build/apps/privacy" },
  { area: "Privacy / ZK", name: "Stellar Private Payments (Nethermind)", whatItDoes: "Privacy-pool implementation (Circom/Groth16) hiding counterparties and amounts within a shielded pool.", maturity: "preview", availability: "Testnet developer preview, unaudited.", buildWith: "Counterparty-private payments.", limitations: "UTXO model grafted on accounts; high proving cost; anonymity set small.", opportunity: "Niche; compliance posture harder to explain to judges.", sourceUrl: "https://developers.stellar.org/docs/build/apps/privacy" },
  { area: "Privacy / ZK", name: "Noir + RISC Zero verifiers", whatItDoes: "rs-soroban-ultrahonk (Nethermind) verifies Noir/Barretenberg UltraHonk proofs (Protocol 28+); stellar-risc0-verifier verifies Groth16-wrapped RISC Zero receipts.", maturity: "testnet", availability: "Crates published; UltraHonk verifier audited by OZ Sept 2026 (0.1.1 fixes two bugs).", buildWith: "Prove arbitrary Rust computation (RISC Zero) or Noir circuits and verify on Soroban.", limitations: "UltraHonk verifier is non-ZK flavour; RISC Zero proving needs Bonsai or beefy hardware.", opportunity: "Proof-of-solvency / reserves for anchors; eligibility proofs.", sourceUrl: "https://github.com/stellar/stellar-dev-skill/blob/main/skills/zk-proofs/SKILL.md" },
  { area: "Cross-chain", name: "Circle CCTP V2 on Stellar", whatItDoes: "Burn-and-mint native USDC between Stellar (domain 27) and 23 chains via TokenMessengerMinter, MessageTransmitter and CctpForwarder Soroban contracts.", maturity: "mainnet", availability: "Mainnet since May 19 2026; testnet contracts exist (community PoCs). Out of Stellar ~5s; into Stellar 15-19 min standard or 8-20s fast (0-13 bps).", buildWith: "Treasury rebalancing, cross-chain payouts, settlement into Stellar.", limitations: "Mis-addressed inbound mints are unrecoverable; 7th decimal truncated; no Circle forwarding service/upfront fees for Stellar.", opportunity: "Programmatic treasury rebalancing from a Stellar smart account.", sourceUrl: "https://whalehub.io/blog/bridge-usdc-to-stellar" },
  { area: "Cross-chain", name: "Axelar GMP / ITS and LayerZero (USDT0)", whatItDoes: "Axelar connected Feb 2026 (ITS hub mode; solvBTC, SHx, XLM via Squid). LayerZero OFT powers USDT0 on Stellar. Both support arbitrary messaging.", maturity: "mainnet", availability: "Mainnet; testnet support varies.", buildWith: "Cross-chain contract calls, multichain tokens.", limitations: "Extra validator/DVN trust layer; axlUSDC not circulating on Stellar.", opportunity: "Cross-chain collateral messaging; too fragile for a 4-day demo.", sourceUrl: "https://www.skills.sh/stellar/stellar-dev-skill/cross-chain" },
  { area: "RWA", name: "Tokenized assets on Stellar", whatItDoes: "$6B+ RWA (Dec 17 2026), 12.7% global share, #4 chain. Issuers: Spiko (SAFO $1.65B on Stellar, EUTBL), Realiz, Tradable (private credit), Ondo USDY, Franklin BENJI, WisdomTree, Janus Henderson/Centrifuge (deJTRSY, deJAAA, JQQQ), Etherfuse (CETES, USTRY, TESOURO), State Street/Galaxy SWEEP, Archax, Societe Generale EURCV.", maturity: "mainnet", availability: "Mainnet; most tokens are AUTH_REQUIRED + REVOCABLE + CLAWBACK and KYC-gated; not on testnet.", buildWith: "Collateral, financing, payments with fund shares; SAC gives contracts the same issuer controls.", limitations: "~0.1% used in DeFi; NAV published once per business day; legal wrappers restrict permissionless pools.", opportunity: "SDF (Dec 21 2026): 'the next step is putting these assets to work: posted as collateral, financed in repo, or spent in a payment.'", sourceUrl: "https://stellar.org/blog/foundation-news/stellar-2026-year-in-review" },
  { area: "RWA", name: "Stellar Asset Contract issuer controls", whatItDoes: "With AUTH_REQUIRED a contract address must be set_authorized(true) by the issuer before holding a balance; AUTH_REVOCABLE lets the issuer deauthorize; clawback works on contract balances created after the flag; contracts can call authorized(addr) to check status.", maturity: "mainnet", availability: "Mainnet + testnet; soroban-sdk token::StellarAssetClient.", buildWith: "Compliance-aware DeFi where the issuer allowlists counterparties and the protocol contract itself.", limitations: "Deauthorized counterparties block transfers (#11); design 'compliance hold' states.", opportunity: "Repo/financing that honours transfer restrictions natively - impossible on vanilla ERC-20 without extra permission layers.", sourceUrl: "https://developers.stellar.org/docs/tokens/stellar-asset-contract" },
  { area: "Oracles", name: "SEP-40 oracles: Reflector, RedStone", whatItDoes: "Standard consumer interface (lastprice, price, prices, decimals, resolution, assets, base). Reflector: CEX/DEX and fiat feeds. RedStone: 47-55 feeds incl. USDY, BENJI, deJTRSY, deJAAA, CETES, USTRY, TESOURO, XAUm; 18+ SEP-40 compliant on mainnet.", maturity: "mainnet", availability: "Mainnet and testnet (Reflector testnet CCYOZJ...RN63, RedStone testnet CBIHT4...6BK3 as used by Beacon; verify before use).", buildWith: "NAV-based valuation with explicit staleness windows.", limitations: "Fund NAV is daily; Blend-style 24h staleness rejection freezes RWA markets on weekends.", opportunity: "Term financing that only needs NAV at open/close/margin events tolerates daily NAV gracefully.", sourceUrl: "https://www.redstone.finance/blog/from-issuance-to-markets-pricing-rwas-on-stellar" },
  { area: "Developer tools", name: "Stellar CLI 30.x, Rust SDK 30.x, JS SDK 17.4+, Stellar Dev Skill, Raven MCP", whatItDoes: "Build/deploy/invoke contracts; AI coding assistants get current Stellar context via skills.stellar.org and raven.stellar.buzz MCP; Lab and stellar.expert for verification.", maturity: "mainnet", availability: "Required: wasm32v1-none target, Node >= 22.12.", buildWith: "Everything; also TypeScript bindings via `stellar contract bindings typescript`.", limitations: "SDK bump mandatory post-Bell for ledger decoding.", opportunity: "Fast iteration; judges expect CLI-reproducible deployments.", sourceUrl: "https://developers.stellar.org/docs/tools/cli" },
  { area: "Stablecoins", name: "Native stablecoins on Stellar", whatItDoes: "USDC (Circle, CCTP), EURC, PYUSD, USDY (yield), MGUSD (MoneyGram via Bridge/M0, Jun 2026), USDT0 (LayerZero), EURCV (SocGen-FORGE).", maturity: "mainnet", availability: "Mainnet; Circle testnet USDC faucet limited (20 per request / 2h).", buildWith: "Cash leg for any settlement product.", limitations: "Testnet faucets slow -> most entries use self-issued test dollars (labelled).", opportunity: "Repo cash leg in USDC; EURC for Spiko EUTBL-style euro collateral later.", sourceUrl: "https://stellar.org/blog/foundation-news/stellar-2026-year-in-review" },
];

export type IdeaSeed = {
  rank: number;
  name: string;
  category: string;
  oneLiner: string;
  problem: string;
  customer: string;
  solution: string;
  whyStellar: string;
  stellarTech: string[];
  competitors: string;
  hackathonOverlap: string;
  differentiation: string;
  revenue: string;
  complexity: string;
  hackathonScope: string;
  unconventional: boolean;
  scores: [number, number, number, number, number, number, number]; // feas/20, innov/25, market/20, stellar/15, techdiff/10, demo/5, code/5
  verdict: "winner" | "finalist" | "viable" | "reject";
  rationale: string;
};

export const ideaSeeds: IdeaSeed[] = [
  {
    rank: 1, name: "Apogee Repo", category: "RWA / institutional settlement",
    oneLiner: "Bilateral term repo for tokenized Treasuries on Stellar: borrow stablecoins against fund shares without selling them, with atomic DvP, oracle haircuts, margin calls and issuer-compliant collateral delivery.",
    problem: "$6B of tokenized Treasuries/funds sit on Stellar; ~0.1% is put to work. Holders who need short-term cash must redeem (cut-offs, T+1, fees, lost yield). Pooled lenders (Blend/Templar) hold ~$2-10M of RWA because 24/7 pricing, liquidation engines and permissionless pools don't fit daily-NAV, transfer-restricted fund tokens. Meanwhile institutions finance $7.5T/month of tokenized Treasuries via repo on private ledgers (Broadridge DLR, Kinexys) that fintechs, anchors and crypto-native treasuries cannot access.",
    customer: "Borrowers: treasuries of fintechs/anchors/market makers/DAOs holding USDY, SAFO, deJTRSY, BENJI who need 1-30 day USDC liquidity. Lenders: stablecoin treasuries and funds wanting secured, fixed-term yield above T-bill rate. Issuers: want their tokens 'financeable' so they are worth holding.",
    solution: "A Soroban repo desk: lenders post escrowed cash offers (rate, haircut, term, eligible collateral); borrowers hit them in one atomic transaction (collateral -> contract, cash -> borrower). Interest accrues actual/360; borrower closes any time after min term (repurchase leg); after maturity + grace the lender claims collateral with excess returned at oracle NAV. Lender can issue a margin call when NAV*collateral falls below threshold; borrower tops up; roll extends term with both signatures. The contract checks the collateral SAC's authorized() flag for both parties so regulated tokens can always be delivered.",
    whyStellar: "Only Stellar gives a contract the issuer's native transfer controls (AUTH_REQUIRED/REVOCABLE/CLAWBACK apply to contract balances via SAC) - repo on restricted fund tokens needs no bespoke permission layer. SEP-40 NAV feeds (RedStone prices USDY/BENJI/deJTRSY on mainnet) cover valuation; 5s finality and ~$0.00001 fees make daily/intraday repo economical; and the SDF named 'financed in repo' as the network's next step on Dec 21 2026.",
    stellarTech: ["Soroban (Rust SDK 30)", "SAC issuer controls (set_authorized/authorized/clawback)", "SEP-40 oracles (Reflector/RedStone + own NAV feed)", "Contract events + RPC getEvents indexer", "Stellar Wallets Kit (Freighter/xBull)", "Smart Account Kit passkeys (P2)", "CAP-78 precise TTL for deal storage", "CAP-84 W addresses for per-deal references (P2)"],
    competitors: "Broadridge DLR, JPM Kinexys TCN (private, bank-only); Ondo Nexus (redemption, not financing); Blend, Templar, Flux (pooled lending with liquidations); Maple/Centrifuge (credit pools).",
    hackathonOverlap: "Adjacent: Haircut (risk oracle), Beacon, Mercury, Navline (all pooled Blend-style lending). No repo / fixed-term bilateral financing found among ~35 inspected repos. Not an exhaustive scan of 1,079 builds.",
    differentiation: "Fixed term + fixed rate + title transfer + bilateral pricing (no utilization curve), no liquidation engine (NAV only at open/margin/close), compliance gates read from the token itself, roll and margin-call lifecycle. It is the financing primitive institutions actually use, on a public chain, for counterparties banks don't serve.",
    revenue: "Desk fee in bps of principal per trade (e.g. 2-5 bps), premium RFQ for issuers/anchors, white-label desks for RWA issuers, data/API subscriptions (repo rate benchmark for tokenized Treasuries).",
    complexity: "Medium. One core contract (~700 LOC Rust), one SEP-40 NAV oracle contract, mock AUTH_REQUIRED collateral token, indexer, Next.js app.",
    hackathonScope: "P0: post/cancel offer, atomic open, close, default claim, NAV oracle, compliance check, desk + blotter UI, verify page, tests, CI. P1: margin call/top-up, roll, issuer console, live RedStone mainnet transparency. P2: passkey smart accounts, W-address deal references, Haircut-style attestations as haircut input.",
    unconventional: true,
    scores: [17, 21, 18, 13, 8, 4, 4], verdict: "winner",
    rationale: "Highest combination of market evidence ($7.5T/month precedent, SDF-stated priority), white space in the event, genuine Stellar dependency (SAC issuer controls), and a demo that is dramatic yet fully on-chain within 4 days."
  },
  {
    rank: 2, name: "Primary Rail", category: "RWA distribution",
    oneLiner: "On-chain subscription/redemption order router for tokenized funds: distributors submit orders, the transfer agent approves, settlement is DvP at oracle-struck NAV.",
    problem: "Every issuer (Spiko, Tradable, Franklin) runs a bespoke portal; fintech distributors integrate each one separately; subscriptions settle off-chain by wire while the token mints later.",
    customer: "Fund issuers/transfer agents and fintech distributors (neobanks, anchors) wanting to offer tokenized Treasuries to their customers.",
    solution: "Order book contract with TA approval step, allowlist checks via SAC authorized(), NAV strike from SEP-40, atomic mint-vs-USDC settlement, and distributor fee sharing.",
    whyStellar: "Issuer controls via SAC, cheap settlement, existing issuer base on Stellar.",
    stellarTech: ["Soroban", "SAC admin mint", "SEP-40", "Muxed addresses for distributor sub-accounts"],
    competitors: "Calastone, Allfunds (off-chain), Securitize, Ondo's own flows.",
    hackathonOverlap: "None found.",
    differentiation: "Multi-issuer, distributor-centric, compliance-aware primary market.",
    revenue: "Bps on subscriptions, distributor SaaS.",
    complexity: "Medium.",
    hackathonScope: "Order router + TA console + distributor app with mock fund.",
    unconventional: false,
    scores: [15, 17, 16, 12, 7, 3, 4], verdict: "finalist",
    rationale: "Strong B2B logic but the demo is bureaucratic (approvals) and the value depends on issuer adoption that a hackathon cannot show."
  },
  {
    rank: 3, name: "Veil Settle", category: "Privacy",
    oneLiner: "Confidential B2B supplier settlement: amounts hidden from competitors, visible to a designated auditor, using OpenZeppelin confidential tokens.",
    problem: "Public stablecoin rails leak supplier pricing and payroll; institutions cite amount privacy as the blocker.",
    customer: "Corporates paying suppliers/payroll on-chain; foundations paying grantees.",
    solution: "Invoice -> confidential transfer -> auditor view; register counterparties; export auditor proofs.",
    whyStellar: "Confidential token preview exists only on Stellar with built-in auditor registry.",
    stellarTech: ["Confidential tokens (preview)", "UltraHonk verifier", "Noir"],
    competitors: "Zama fhEVM apps, Aztec, Canton.",
    hackathonOverlap: "SDF staff 'vibe-coded a private payroll app in 20 minutes'; expect several entries.",
    differentiation: "Invoice lifecycle + auditor workflow.",
    revenue: "SaaS per seat.",
    complexity: "High (browser proving, preview toolchain).",
    hackathonScope: "Risky to finish in 4 days.",
    unconventional: true,
    scores: [9, 18, 15, 13, 7, 4, 3], verdict: "finalist",
    rationale: "High innovation and market fit but feasibility is poor: preview-only stack, non-ZK verifier caveat, and likely overlap."
  },
  {
    rank: 4, name: "Rebalance Orbit", category: "Cross-chain treasury",
    oneLiner: "Policy-driven USDC treasury rebalancing from a Stellar smart account across CCTP V2 chains.",
    problem: "Multi-chain businesses manually shuffle USDC across chains; Circle lists 'programmatic treasury rebalancing' as a CCTP use case but nobody wraps it in on-chain policy.",
    customer: "Fintechs/exchanges/DAOs holding USDC on several chains.",
    solution: "Smart account with spending-limit policy calling CCTP depositForBurn to Base/Arbitrum/Solana based on target allocations.",
    whyStellar: "Native CCTP contracts + smart account policies + 5s finality out of Stellar.",
    stellarTech: ["CCTP V2 Soroban contracts", "Smart Account Kit", "OZ SpendingLimitPolicy"],
    competitors: "Circle Programmable Wallets, Safe + bridges, Fireblocks.",
    hackathonOverlap: "Fisc touched EVM chains; no dedicated CCTP rebalancer found.",
    differentiation: "On-chain policy + attestation tracking.",
    revenue: "Bps on volume.",
    complexity: "High (attestation flows, testnet reliability).",
    hackathonScope: "Demo is fragile across two testnets.",
    unconventional: true,
    scores: [11, 16, 15, 11, 7, 4, 4], verdict: "viable",
    rationale: "Good story, but cross-chain testnet fragility threatens the 30-point working-product criterion."
  },
  {
    rank: 5, name: "Coupon Engine", category: "RWA operations",
    oneLiner: "Snapshot-based coupon/dividend distribution for tokenized credit using Yardstick trustline creation and W-address references.",
    problem: "Issuers of tokenized private credit (Realiz, Tradable) distribute monthly income to thousands of holders with off-chain scripts.",
    customer: "RWA issuers and transfer agents.",
    solution: "Holder snapshot via events, pro-rata distribution contract, auto trustline creation for recipients.",
    whyStellar: "CAP-73 trust() from contracts; cheap mass payouts.",
    stellarTech: ["Soroban", "CAP-73 SAC trust", "Events indexer"],
    competitors: "Superfluid, Sablier (streaming), issuer in-house tooling.",
    hackathonOverlap: "None found.",
    differentiation: "Compliance-aware (only authorized holders), batch efficient.",
    revenue: "Per-distribution fee.",
    complexity: "Medium-low.",
    hackathonScope: "Feasible but low wow factor.",
    unconventional: true,
    scores: [16, 13, 13, 12, 6, 3, 4], verdict: "viable",
    rationale: "Solid utility but judges may see it as back-office plumbing with modest innovation."
  },
  {
    rank: 6, name: "Trade Orbit", category: "Africa / trade finance",
    oneLiner: "Yield-bearing documentary escrow for cross-border importers: locked USDC earns tokenized T-bill yield until shipping documents release it.",
    problem: "Intra-African trade ($213.8B) is constrained by FX liquidity and payment friction; importers lock working capital for 30-60 days.",
    customer: "Importers/exporters in Nigeria, Kenya, Ghana and their fintech partners.",
    solution: "Escrow swaps to tokenized T-bill, releases on document hash + counterparty confirmation, yield split.",
    whyStellar: "Anchors/MGUSD on-ramps, SDEX FX, RWA availability.",
    stellarTech: ["Soroban", "SDEX path payments", "RWA tokens"],
    competitors: "Letters of credit, Flutterwave/Paystack B2B, TradeFi startups.",
    hackathonOverlap: "Escrow is the most saturated category (5+ entries).",
    differentiation: "Yield + document trigger.",
    revenue: "Bps + yield share.",
    complexity: "Medium.",
    hackathonScope: "Feasible with mocks.",
    unconventional: false,
    scores: [13, 14, 15, 11, 6, 4, 4], verdict: "viable",
    rationale: "Escrow saturation drags innovation; off-chain document trust undermines the on-chain story."
  },
  {
    rank: 7, name: "NetHub Africa", category: "Africa / payments",
    oneLiner: "Multilateral FX netting hub for African fintechs settling net positions in USDC on Stellar.",
    problem: "Banks route cross-currency African payments through USD twice; 36% of banks cite FX liquidity as the top constraint.",
    customer: "Fintechs and PSPs with bilateral flows across NGN/KES/GHS corridors.",
    solution: "Netting cycles computed off-chain, settled on-chain with path payments and a settlement contract.",
    whyStellar: "Anchors, SDEX, stablecoins per currency.",
    stellarTech: ["Path payments", "Soroban settlement"],
    competitors: "PAPSS, Onafriq, Flutterwave treasury.",
    hackathonOverlap: "None found.",
    differentiation: "Multilateral netting on a public ledger.",
    revenue: "Per-cycle fee.",
    complexity: "High (needs many participants to demo).",
    hackathonScope: "Demo needs simulated participants.",
    unconventional: false,
    scores: [10, 16, 16, 10, 7, 3, 3], verdict: "viable",
    rationale: "Real problem but the value appears only with a network of participants; weak hackathon demo."
  },
  {
    rank: 8, name: "Solvency Proof", category: "Privacy / compliance",
    oneLiner: "ZK proof-of-reserves for Stellar anchors using RISC Zero receipts verified on Soroban.",
    problem: "Anchors and stablecoin issuers prove reserves with PDFs; users cannot verify.",
    customer: "Anchors, regional stablecoin issuers (cNGN, MGUSD-style).",
    solution: "Prove liabilities <= reserves over signed bank statements inside a zkVM; publish proof on-chain.",
    whyStellar: "BN254 host functions + Nethermind verifier.",
    stellarTech: ["RISC Zero verifier", "CAP-74 BN254"],
    competitors: "Chainlink PoR, Summa.",
    hackathonOverlap: "None found.",
    differentiation: "On-chain verification on Stellar.",
    revenue: "Attestation subscription.",
    complexity: "High (proving pipeline).",
    hackathonScope: "Proof generation time risk.",
    unconventional: true,
    scores: [10, 17, 12, 11, 8, 3, 4], verdict: "viable",
    rationale: "Technically impressive but reserve data is mocked, so the demo proves little; market willingness to pay unclear."
  },
  {
    rank: 9, name: "Fleet Forge", category: "Developer tools",
    oneLiner: "Contract fleet manager using CAP-85 external executables: deploy per-tenant contracts and upgrade them atomically.",
    problem: "Teams deploying many contract instances (per vault, per deal) cannot upgrade them consistently.",
    customer: "Soroban protocol teams.",
    solution: "Registry + CLI + dashboard managing executable references and migrations (CAP-86).",
    whyStellar: "Only Stellar has CAP-85/86.",
    stellarTech: ["CAP-85", "CAP-86", "Stellar CLI"],
    competitors: "OpenZeppelin Upgrades (EVM).",
    hackathonOverlap: "None found.",
    differentiation: "First tooling for fleet upgrades.",
    revenue: "OSS + hosted dashboard.",
    complexity: "Medium.",
    hackathonScope: "Feasible.",
    unconventional: true,
    scores: [14, 15, 8, 13, 8, 2, 4], verdict: "viable",
    rationale: "Strong Stellar-native novelty, weak market-fit score with these judges' rubric."
  },
  {
    rank: 10, name: "Meter", category: "AI payments",
    oneLiner: "MPP session-channel marketplace for inference/data endpoints with per-token billing.",
    problem: "Agents need metered pay-per-token access without API keys.",
    customer: "AI API providers and agent developers.",
    solution: "Provider registry + MPP session channels + usage receipts.",
    whyStellar: "MPP channels live on Stellar.",
    stellarTech: ["MPP session", "one-way-channel contract"],
    competitors: "x402 Bazaar, Skyfire, Nevermined.",
    hackathonOverlap: "Many x402/MPP entries.",
    differentiation: "Marketplace layer only.",
    revenue: "Take rate.",
    complexity: "Medium.",
    hackathonScope: "Feasible.",
    unconventional: false,
    scores: [15, 9, 13, 12, 5, 4, 4], verdict: "reject",
    rationale: "Saturated category; thin differentiation."
  },
  {
    rank: 11, name: "Mandate", category: "Payments",
    oneLiner: "SEPA-style direct-debit mandates via smart-account spending policies.",
    problem: "Crypto is push-only; billers cannot pull.",
    customer: "SaaS, utilities, lenders collecting repayments.",
    solution: "Merchant signer scoped by spending-limit policy on the payer's smart account.",
    whyStellar: "Smart Account Kit policies.",
    stellarTech: ["Smart Account Kit", "OZ SpendingLimitPolicy"],
    competitors: "Loop Crypto, Visa auto-payments.",
    hackathonOverlap: "Berth, OrbitPay (vanmuse), Paystream - saturated.",
    differentiation: "Marginal.",
    revenue: "Per mandate.",
    complexity: "Medium.",
    hackathonScope: "Feasible.",
    unconventional: false,
    scores: [16, 8, 15, 10, 4, 3, 4], verdict: "reject",
    rationale: "Rejected on saturation: at least three polished subscription entries already exist."
  },
  {
    rank: 12, name: "PQ Migrate", category: "Infrastructure",
    oneLiner: "Post-quantum signer migration kit for issuers and treasuries (ML-DSA custom accounts).",
    problem: "Long-lived tokenized assets need quantum-safe authorization.",
    customer: "Issuers, custodians.",
    solution: "Custom account with hybrid Ed25519+ML-DSA rules and rotation tooling.",
    whyStellar: "CAP-87 host functions.",
    stellarTech: ["CAP-87 ML-DSA"],
    competitors: "Crossmint PQ signers (live Dec 17 2026).",
    hackathonOverlap: "BellVault, QuasarVault, Weakest Signer.",
    differentiation: "Low.",
    revenue: "Consulting/tooling.",
    complexity: "Medium.",
    hackathonScope: "Feasible.",
    unconventional: true,
    scores: [13, 11, 9, 12, 6, 3, 4], verdict: "reject",
    rationale: "Protocol-novelty crowd already covered this; Crossmint ships it commercially."
  },
  {
    rank: 13, name: "Receivables Exchange", category: "Invoice finance",
    oneLiner: "Tokenized invoice financing marketplace for African SMEs.",
    problem: "SMEs wait 60-90 days for invoice payment.",
    customer: "SMEs, financiers.",
    solution: "Invoice NFT-like records, financier bids, repayment waterfall.",
    whyStellar: "Cheap settlement.",
    stellarTech: ["Soroban"],
    competitors: "Centrifuge, Goldfinch, Polytrade.",
    hackathonOverlap: "InvoiceShield and others.",
    differentiation: "Low.",
    revenue: "Bps.",
    complexity: "Medium.",
    hackathonScope: "Feasible.",
    unconventional: false,
    scores: [14, 7, 14, 9, 4, 3, 4], verdict: "reject",
    rationale: "Well-trodden across every chain; Stellar adds little beyond cost."
  },
  {
    rank: 14, name: "Agent Vault", category: "AI agents",
    oneLiner: "Spending-policy vault for AI agent wallets.",
    problem: "Agent keys leak or go off-script.",
    customer: "Agent developers.",
    solution: "Caps, allow-lists, co-signing.",
    whyStellar: "Soroban auth model.",
    stellarTech: ["Soroban", "Reflector"],
    competitors: "OZ smart account policies.",
    hackathonOverlap: "At least 6 near-identical entries (OrbitGuard x3, QuasarVault, Fisc, transact-guardrail).",
    differentiation: "None.",
    revenue: "n/a",
    complexity: "Low.",
    hackathonScope: "Feasible.",
    unconventional: false,
    scores: [17, 5, 12, 11, 3, 3, 4], verdict: "reject",
    rationale: "Most saturated concept in the event."
  },
  {
    rank: 15, name: "Milestone Escrow", category: "Escrow",
    oneLiner: "Milestone escrow for freelancers and agents.",
    problem: "Trust between client and contractor.",
    customer: "Freelancers.",
    solution: "Lock, release, arbiter.",
    whyStellar: "Cheap.",
    stellarTech: ["Soroban", "Claimable balances"],
    competitors: "Trustless Work (Stellar), Escrow.com.",
    hackathonOverlap: "5+ entries.",
    differentiation: "None.",
    revenue: "n/a",
    complexity: "Low.",
    hackathonScope: "Feasible.",
    unconventional: false,
    scores: [18, 3, 10, 9, 2, 3, 4], verdict: "reject",
    rationale: "Ordinary clone; an existing Stellar product (Trustless Work) already does it."
  },
];

export type TaskSeed = {
  day: string;
  title: string;
  detail: string;
  track: "contracts" | "backend" | "frontend" | "docs" | "demo" | "ops";
  hours: number;
  priority: "P0" | "P1" | "P2";
};

export const taskSeeds: TaskSeed[] = [
  // Day 0 - Thu Dec 25 (evening, ~5h)
  { day: "Day 0 · Thu Dec 25", title: "Repo + toolchain", detail: "Public GitHub repo (MIT), Cargo workspace, stellar-cli 30.0.1+, rustup target wasm32v1-none, Node 22.12+, pnpm. CI skeleton (cargo test, vitest, build).", track: "ops", hours: 1, priority: "P0" },
  { day: "Day 0 · Thu Dec 25", title: "Testnet identities + assets", detail: "Generate issuer, lender, borrower, deployer identities (friendbot). Issue tTBILL with AUTH_REQUIRED|AUTH_REVOCABLE|AUTH_CLAWBACK_ENABLED; deploy its SAC; issue tUSDC (label as test dollar) or use Circle testnet USDC CBIELTK6... if faucet suffices.", track: "ops", hours: 1, priority: "P0" },
  { day: "Day 0 · Thu Dec 25", title: "Contract skeleton + storage design", detail: "repo_desk: Config, Offer, Trade structs; DataKey enum; error enum; events. Decide interest math (simple, actual/360, bps) and fixed-point NAV (14 decimals from SEP-40).", track: "contracts", hours: 2, priority: "P0" },
  { day: "Day 0 · Thu Dec 25", title: "Next.js app scaffold + Postgres", detail: "Next 16 app, Tailwind, Drizzle tables: offers, trades, events, nav_prices. Env handling, health route.", track: "backend", hours: 1, priority: "P0" },
  // Day 1 - Fri Dec 26 (~12h)
  { day: "Day 1 · Fri Dec 26", title: "nav_oracle contract (SEP-40)", detail: "Implement lastprice/price/prices/decimals/resolution/assets/base + admin set_price. Tests. Deploy to testnet; publish tTBILL NAV = 1.0000.", track: "contracts", hours: 2, priority: "P0" },
  { day: "Day 1 · Fri Dec 26", title: "repo_desk: post_offer / cancel_offer", detail: "Lender escrows cash into contract on post (require_auth + token.transfer). Params: cash_token, collateral_token, principal_max, rate_bps, haircut_bps, term_secs, min_term_secs, expiry. Emit offer_posted.", track: "contracts", hours: 2, priority: "P0" },
  { day: "Day 1 · Fri Dec 26", title: "repo_desk: open (atomic DvP)", detail: "Borrower hits offer with principal: read NAV via SEP-40 (staleness <= max_age), collateral_amount = principal * (1 + haircut) / NAV; check collateral SAC authorized(lender) && authorized(borrower) via try_ (skip if not SAC/no admin); transfer collateral borrower->contract; transfer cash contract->borrower; create Trade; emit trade_opened.", track: "contracts", hours: 3, priority: "P0" },
  { day: "Day 1 · Fri Dec 26", title: "repo_desk: close + claim_default", detail: "close: borrower repays principal + interest(actual/360, min 1 day) to lender, collateral returned (compliance hold if borrower deauthorized). claim_default: after maturity + grace, lender receives collateral worth debt at current NAV, excess returned to borrower. Emit events.", track: "contracts", hours: 2, priority: "P0" },
  { day: "Day 1 · Fri Dec 26", title: "Contract tests (>= 20)", detail: "Happy path, auth failures, stale NAV, haircut math, unauthorized counterparty (AUTH_REQUIRED SAC in test env via register_stellar_asset_contract_v2 + set_authorized), early close, default with excess, double-close guards, overflow checks.", track: "contracts", hours: 3, priority: "P0" },
  // Day 2 - Sat Dec 27 (~12h)
  { day: "Day 2 · Sat Dec 27", title: "Margin call / top_up / roll", detail: "margin_call(lender): if collateral*NAV < principal*(1+maintenance_bps) set MarginCalled + deadline; top_up(borrower) clears it; after deadline lender may claim_default. roll(borrower, lender both auth): extend maturity at new rate, capitalize interest. Tests.", track: "contracts", hours: 3, priority: "P1" },
  { day: "Day 2 · Sat Dec 27", title: "Deploy v1 to testnet + CLI e2e script", detail: "scripts/e2e.sh: deploy, issuer authorizes desk/lender/borrower, post offer, open, close, default path. Writes deployments/testnet.json and evidence.json with every tx hash.", track: "ops", hours: 2, priority: "P0" },
  { day: "Day 2 · Sat Dec 27", title: "Indexer + API", detail: "Poll RPC getEvents for repo_desk; upsert offers/trades/events; routes /api/book, /api/trades, /api/trades/[id], /api/nav. TypeScript bindings via `stellar contract bindings typescript`.", track: "backend", hours: 3, priority: "P0" },
  { day: "Day 2 · Sat Dec 27", title: "Wallet + Desk UI", detail: "Stellar Wallets Kit connect (Freighter/xBull), Desk page: order book of lend offers, post-offer form, hit-offer dialog with live haircut/collateral calculation and simulation preview.", track: "frontend", hours: 4, priority: "P0" },
  // Day 3 - Sun Dec 28 (~11h)
  { day: "Day 3 · Sun Dec 28", title: "Blotter + Trade detail", detail: "Open/closed trades with accrued interest ticking, LTV vs NAV, status badges; trade page with event timeline (stellar.expert links) and actions: close, top-up, margin call, claim default, roll.", track: "frontend", hours: 3, priority: "P0" },
  { day: "Day 3 · Sun Dec 28", title: "Issuer console", detail: "Authorize/deauthorize addresses on tTBILL SAC, publish NAV to nav_oracle (demo of compliance + NAV shock). Clearly labelled testnet issuer.", track: "frontend", hours: 2, priority: "P1" },
  { day: "Day 3 · Sun Dec 28", title: "Verify + Transparency pages", detail: "Verify: contract IDs, wasm hashes, reproducible build command, all evidence tx hashes with explorer links, `npm run verify` re-checking each hash via RPC. Transparency: read live RedStone mainnet feeds for USDY/deJTRSY (display-only, real data).", track: "frontend", hours: 2, priority: "P1" },
  { day: "Day 3 · Sun Dec 28", title: "README + ARCHITECTURE + SECURITY docs", detail: "Problem, why repo not lending, architecture diagram, contract interface table, how to run in 3 commands, honest limitations (mock collateral, testnet, unaudited), rubric mapping.", track: "docs", hours: 2, priority: "P0" },
  { day: "Day 3 · Sun Dec 28", title: "CI green + lint + security pass", detail: "GitHub Actions: cargo test, cargo clippy -D warnings, vitest, next build. No secrets in repo; rate-limit API; checked arithmetic everywhere.", track: "ops", hours: 2, priority: "P0" },
  // Day 4 - Mon Dec 29 (until 20:00 UTC; target submit by 17:00 UTC)
  { day: "Day 4 · Mon Dec 29", title: "Fresh in-window deployment + evidence regen", detail: "Redeploy final wasm, rerun e2e, regenerate evidence.json, update README IDs.", track: "ops", hours: 1, priority: "P0" },
  { day: "Day 4 · Mon Dec 29", title: "Deploy web app (Vercel) + seeded demo data", detail: "Live link with demo lender/borrower accounts labelled; indexer cron.", track: "ops", hours: 1, priority: "P0" },
  { day: "Day 4 · Mon Dec 29", title: "Record 3-4 min demo video", detail: "Problem -> offer -> atomic open (explorer) -> NAV shock + margin call -> close -> default path -> verify page -> tests.", track: "demo", hours: 2, priority: "P0" },
  { day: "Day 4 · Mon Dec 29", title: "DoraHacks BUIDL submission", detail: "Title, tagline, description with rubric mapping, repo, live link, video, contract IDs, tx hashes, screenshots. Submit by 17:00 UTC to leave buffer before 20:00 UTC deadline.", track: "docs", hours: 1, priority: "P0" },
  { day: "Day 4 · Mon Dec 29", title: "Stretch: passkey smart account borrower", detail: "Smart Account Kit passkey wallet with sponsored fees for the borrower flow (only if everything else is done).", track: "frontend", hours: 3, priority: "P2" },
];

export type SourceSeed = { title: string; url: string; topic: string; note?: string };

export const sourceSeeds: SourceSeed[] = [
  { title: "Stellar Hacks: Full Orbit - DoraHacks page (1,079 builds / 1,975 hackers snapshot)", url: "https://dorahacks.io/hackathon/stellar-hacks-full-orbit", topic: "Hackathon", note: "Direct fetch blocked from this sandbox; figures via search snapshot on 2026-12-25." },
  { title: "Full Orbit rules summary (prizes, judging weights, requirements)", url: "https://devgrantsdaily.com/items/2026-12-11-stellar-hacks-full-orbit/", topic: "Hackathon" },
  { title: "Full Orbit opens submissions (judges build and run submissions, review on-chain references)", url: "https://www.ad-hoc-news.de/boerse/news/marktberichte/stellar-price-full-orbit-hackathon-opens-submissions/70672012", topic: "Hackathon" },
  { title: "2026 on Stellar: year in review ($6B RWA; 'posted as collateral, financed in repo, or spent in a payment')", url: "https://stellar.org/blog/foundation-news/stellar-2026-year-in-review", topic: "Market" },
  { title: "Stellar protocol upgrades (25-30 CAP list)", url: "https://stellar.org/protocol-upgrades", topic: "Protocol" },
  { title: "Yardstick, Protocol 26", url: "https://stellar.org/blog/foundation-news/yardstick-stellar-protocol-26", topic: "Protocol" },
  { title: "Introducing Bell, Protocol 30", url: "https://stellar.org/blog/developers/introducing-bell-protocol-30-on-stellar", topic: "Protocol" },
  { title: "Bell upgrade guide (SDK versions, W addresses, CAP-88 semantics)", url: "https://stellar.org/blog/developers/bell-protocol-30-upgrade-guide", topic: "Protocol" },
  { title: "Stellar Q3 2026 tokenholder report (Zipper, Adapter, Protocol 29)", url: "https://blockworks.com/api/investor-report/stellar-token-holder-report-q3-2026/pdf", topic: "Protocol" },
  { title: "Stellar Asset Contract docs (AUTH_REQUIRED for contract addresses, set_authorized, clawback, muxed transfer)", url: "https://developers.stellar.org/docs/tokens/stellar-asset-contract", topic: "Soroban" },
  { title: "Smart Account Kit (stellar/smart-account-kit)", url: "https://github.com/stellar/smart-account-kit", topic: "Smart accounts" },
  { title: "Smart Account Kit issue #51 (session key execute limitation)", url: "https://github.com/stellar/smart-account-kit/issues/51", topic: "Smart accounts" },
  { title: "Agentic payments overview (x402, MPP)", url: "https://developers.stellar.org/docs/build/agentic-payments", topic: "Agents" },
  { title: "Built on Stellar x402 facilitator", url: "https://developers.stellar.org/docs/build/agentic-payments/x402/built-on-stellar", topic: "Agents" },
  { title: "MPP on Stellar", url: "https://developers.stellar.org/docs/build/agentic-payments/mpp", topic: "Agents" },
  { title: "Privacy on Stellar (confidential tokens, SPP, verifiers)", url: "https://developers.stellar.org/docs/build/apps/privacy", topic: "Privacy" },
  { title: "ZK proofs skill (verifier status matrix, non-ZK UltraHonk caveat)", url: "https://github.com/stellar/stellar-dev-skill/blob/main/skills/zk-proofs/SKILL.md", topic: "Privacy" },
  { title: "Remura confidential USDC mainnet pilot repo", url: "https://github.com/Remi-FZC-LLC/stellar-confidential-token", topic: "Privacy" },
  { title: "Cross-chain skill (CCTP, Axelar, LayerZero, NEAR Intents)", url: "https://www.skills.sh/stellar/stellar-dev-skill/cross-chain", topic: "Cross-chain" },
  { title: "How to bridge USDC to Stellar (CCTP V2 details, domain 27)", url: "https://whalehub.io/blog/bridge-usdc-to-stellar", topic: "Cross-chain" },
  { title: "RedStone: pricing RWAs on Stellar (feeds, Blend $2M RWA, Templar $8.4M)", url: "https://www.redstone.finance/blog/from-issuance-to-markets-pricing-rwas-on-stellar", topic: "Oracles" },
  { title: "RedStone adopts SEP-40", url: "https://blog.redstone.finance/2026/06/04/reliability-at-scale-redstone-and-the-data-standard-for-stellars-rwa-moment", topic: "Oracles" },
  { title: "Stellar institutional finance Q3 2026 (Allium): $4.12B RWA, 12.7% share", url: "https://cdn.prod.website-files.com/6a28a84d9525ef655a2a27a5/6af2eb004dd2addd044af4fa_6af2eac7ac8faa339354e1da_stellar-institutional-finance-on-an-open-global-network.pdf", topic: "Market" },
  { title: "Stellar $4.1B RWA, 0.1% utilization (RedStone/CryptoBriefing analysis)", url: "https://github.com/Ricosworks1/blockchain-payment-flow-analysis/releases/tag/market-update-stellar-meridian-4b-rwa-utilization-gap-oct-2026", topic: "Market" },
  { title: "Broadridge DLR: $351B/day Aug 2026, G7 collateral", url: "https://www.broadridge.com/press-release/2026/broadridge-brings-g7-securities-to-institutional-tokenized-repo", topic: "Repo market" },
  { title: "Tokenized collateral and repo scorecard (Canton, Kinexys, DTCC, ECB eligibility)", url: "https://ghandley.substack.com/p/the-tokenisation-scorecard", topic: "Repo market" },
  { title: "Tokenized collateral weighs the same (bank haircut treatment, BUIDL collateral)", url: "https://coincub.com/blog/tokenized-collateral/", topic: "Repo market" },
  { title: "State of RWA 2026 (rwa.xyz $41.6B, Treasuries $14.2B)", url: "https://www.stobox.io/reports/state-of-rwa-2026", topic: "Market" },
  { title: "Intra-African trade $213.8B; FX liquidity top constraint (Starks/AfDB)", url: "https://guardian.ng/business-services/industry/cross-border-payment-bottlenecks-hobble-213-8b-intra-trade-prospect/", topic: "Africa" },
  { title: "Haircut (strongest adjacent hackathon entry)", url: "https://github.com/PhiBao/haircut-stellar", topic: "Competition" },
  { title: "Beacon (RWA borrowing with passkeys + dual oracle)", url: "https://github.com/Chizihn/beacon", topic: "Competition" },
  { title: "Mercury (ratings + collateral desk)", url: "https://github.com/Imdavid21/Mercury", topic: "Competition" },
  { title: "Navline (Blend pools for T-bill shares, NAV oracle)", url: "https://github.com/galaxygaming9999-hub/navline", topic: "Competition" },
  { title: "OrbitGuard (agent spend policy; one of three same-named entries)", url: "https://github.com/dorithesky/orbitguard", topic: "Competition" },
  { title: "Berth (subscriptions, mainnet deployed)", url: "https://github.com/Androlic1/berth", topic: "Competition" },
];
