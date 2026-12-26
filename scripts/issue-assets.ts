// Sets up the testnet demo assets, trustlines, SACs and demo balances.
// Implements docs/05 §3 (steps 2-8) and is idempotent.

import {
  Asset,
  BASE_FEE,
  Horizon,
  Keypair,
  Operation,
  TransactionBuilder,
} from "@stellar/stellar-sdk";
import {
  NETWORK,
  NETWORK_PASSPHRASE,
  baseManifest,
  cliKey,
  horizonUrl,
  keypairFor,
  loadEnv,
  log,
  publicKeyFor,
  readManifest,
  run,
  withRetry,
  writeManifest,
} from "./lib/common.ts";

loadEnv();
const horizon = new Horizon.Server(horizonUrl());

const issuer = keypairFor("issuer");
const cashIssuer = keypairFor("cashIssuer");
const holders = {
  borrower: keypairFor("borrower"),
  lender: keypairFor("lender"),
  feeRecipient: keypairFor("feeRecipient"),
};

const TBILL = new Asset("TBILL", issuer.publicKey());
const TUSDC = new Asset("TUSDC", cashIssuer.publicKey());
const TBILL_FLAGS = 11; // AUTH_REQUIRED (1) | AUTH_REVOCABLE (2) | AUTH_CLAWBACK_ENABLED (8)

function loadAccount(address: string): Promise<any> {
  return withRetry(`loadAccount ${address.slice(0, 6)}…`, () => horizon.loadAccount(address));
}

async function submit(source: Keypair, ops: any[]): Promise<string> {
  const account = await loadAccount(source.publicKey());
  const tx = new TransactionBuilder(account, {
    fee: BASE_FEE,
    networkPassphrase: NETWORK_PASSPHRASE,
  })
    .addOperation(...ops)
    .setTimeout(120)
    .build();
  tx.sign(source);
  const result: any = await withRetry("submitTransaction", () => horizon.submitTransaction(tx));
  return result.hash;
}

function trustlineBalance(account: any, asset: Asset): any | undefined {
  return account.balances.find(
    (b: any) =>
      b.asset_type !== "native" &&
      b.asset_code === asset.getCode() &&
      b.asset_issuer === asset.getIssuer(),
  );
}

async function sacIdFor(asset: Asset): Promise<string | null> {
  try {
    const out = run("stellar", [
      "contract",
      "id",
      "asset",
      "--network",
      NETWORK,
      "--asset",
      `${asset.getCode()}:${asset.getIssuer()}`,
    ]);
    const match = out.trim().match(/C[A-Z2-7]{55}/);
    return match ? match[0] : null;
  } catch {
    return null;
  }
}

function sacIsLive(sac: string): boolean {
  try {
    run("stellar", [
      "contract",
      "invoke",
      "--id",
      sac,
      "--source",
      cliKey("deployer"),
      "--network",
      NETWORK,
      "--",
      "decimals",
    ]);
    return true;
  } catch {
    return false;
  }
}

async function deploySac(asset: Asset): Promise<{ sac: string; deployed: boolean; tx?: string }> {
  const sac = await sacIdFor(asset);
  if (sac && sacIsLive(sac)) return { sac, deployed: false };
  const out = run("stellar", [
    "contract",
    "asset",
    "deploy",
    "--asset",
    `${asset.getCode()}:${asset.getIssuer()}`,
    "--source",
    cliKey("deployer"),
    "--network",
    NETWORK,
  ]);
  const resolved = (await sacIdFor(asset)) ?? out.match(/C[A-Z2-7]{55}/)?.[0] ?? null;
  if (!resolved) throw new Error(`SAC deploy did not produce an id for ${asset.getCode()}`);
  const tx = out.match(/[0-9a-f]{64}/)?.[0];
  return { sac: resolved, deployed: true, tx };
}

async function main(): Promise<void> {
  const manifest = { ...baseManifest(), ...readManifest() };
  manifest.roles = {
    issuer: issuer.publicKey(),
    cashIssuer: cashIssuer.publicKey(),
    deployer: publicKeyFor("deployer"),
    lender: holders.lender.publicKey(),
    borrower: holders.borrower.publicKey(),
    feeRecipient: holders.feeRecipient.publicKey(),
  };
  manifest.assets = manifest.assets ?? {};
  manifest.mintTxs = manifest.mintTxs ?? {};
  manifest.setupTxs = manifest.setupTxs ?? {};

  // 1) Issuer flags: TBILL issuer gets flags 11; cash issuer must stay flag-free.
  let issuerAccount = await loadAccount(issuer.publicKey());
  const flags = issuerAccount.flags as any;
  const hasAllFlags =
    flags.auth_required === true &&
    flags.auth_revocable === true &&
    flags.auth_clawback_enabled === true &&
    flags.auth_immutable === false;
  if (!hasAllFlags) {
    const hasTbillTrustlines = issuerAccount.balances.some(
      (b: any) => b.asset_type !== "native" || false,
    );
    if (hasTbillTrustlines) {
      throw new Error(
        "TBILL issuer already has trustlines/balances without flags 11; flags must be set before trustlines. Use fresh issuer keys.",
      );
    }
    const txHash = await submit(issuer, [Operation.setOptions({ setFlags: TBILL_FLAGS })]);
    manifest.setupTxs.issuerFlags = txHash;
    log(`set issuer flags 11 (tx ${txHash})`);
    issuerAccount = await loadAccount(issuer.publicKey());
  } else {
    log("TBILL issuer flags already set (11)");
  }

  const cashAccount = await loadAccount(cashIssuer.publicKey());
  const cashFlags = cashAccount.flags as any;
  if (
    cashFlags.auth_required ||
    cashFlags.auth_revocable ||
    cashFlags.auth_immutable ||
    cashFlags.auth_clawback_enabled
  ) {
    throw new Error("TUSDC issuer must not have restrictive flags; use a fresh cash issuer key.");
  }
  log("TUSDC issuer has no restrictive flags");

  // 2) Trustlines + authorization.
  for (const [name, holder] of Object.entries(holders)) {
    for (const asset of [TBILL, TUSDC]) {
      let account = await loadAccount(holder.publicKey());
      let line = trustlineBalance(account, asset);
      if (!line) {
        const txHash = await submit(holder, [Operation.changeTrust({ asset })]);
        manifest.setupTxs[`trustline.${name}.${asset.getCode()}`] = txHash;
        log(`created ${asset.getCode()} trustline for ${name} (tx ${txHash})`);
        account = await loadAccount(holder.publicKey());
        line = trustlineBalance(account, asset);
      }
      if (asset === TBILL) {
        if (!line) throw new Error(`TBILL trustline missing for ${name} after changeTrust`);
        if (!line.is_authorized) {
          const txHash = await submit(issuer, [
            Operation.setTrustLineFlags({
              trustor: holder.publicKey(),
              asset: TBILL,
              flags: { authorized: true },
            }),
          ]);
          manifest.setupTxs[`trustlineAuthorization.${name}.TBILL`] = txHash;
          log(`authorized TBILL trustline for ${name} (tx ${txHash})`);
        } else {
          log(`TBILL trustline for ${name} already authorized`);
        }
      }
    }
  }

  // 3) Deploy the SACs from the deployer key.
  const tbillSac = await deploySac(TBILL);
  const tusdcSac = await deploySac(TUSDC);
  log(`TBILL SAC ${tbillSac.sac}${tbillSac.deployed ? " (deployed)" : " (existing)"}`);
  log(`TUSDC SAC ${tusdcSac.sac}${tusdcSac.deployed ? " (deployed)" : " (existing)"}`);

  manifest.assets.TBILL = {
    code: "TBILL",
    issuer: issuer.publicKey(),
    sac: tbillSac.sac,
    flags: 11,
    decimals: 7,
    ...(tbillSac.tx ? { sacDeployTx: tbillSac.tx } : {}),
  };
  manifest.assets.TUSDC = {
    code: "TUSDC",
    issuer: cashIssuer.publicKey(),
    sac: tusdcSac.sac,
    flags: 0,
    decimals: 7,
    ...(tusdcSac.tx ? { sacDeployTx: tusdcSac.tx } : {}),
  };

  // 4) Mint demo balances (issuer payment). Only send when the balance is 0 so
  // re-runs after demo activity do not mint extra tokens.
  const targets: Array<{ role: keyof typeof holders; asset: Asset; amount: string; issuer: Keypair }> = [
    { role: "borrower", asset: TBILL, amount: "500000", issuer },
    { role: "lender", asset: TBILL, amount: "100000", issuer },
    { role: "lender", asset: TUSDC, amount: "1000000", issuer: cashIssuer },
    { role: "feeRecipient", asset: TUSDC, amount: "10000", issuer: cashIssuer },
    { role: "borrower", asset: TUSDC, amount: "5000", issuer: cashIssuer },
  ];
  let freshMint = true;
  for (const target of targets) {
    const holder = holders[target.role];
    const account = await loadAccount(holder.publicKey());
    const line = trustlineBalance(account, target.asset);
    if (!line) throw new Error(`missing trustline for ${target.role} ${target.asset.getCode()}`);
    const current = Number(line.balance);
    const key = `${target.role}.${target.asset.getCode()}`;
    if (current === 0) {
      const txHash = await submit(target.issuer, [
        Operation.payment({
          destination: holder.publicKey(),
          asset: target.asset,
          amount: target.amount,
        }),
      ]);
      manifest.mintTxs[key] = txHash;
      log(`minted ${target.amount} ${target.asset.getCode()} to ${target.role} (tx ${txHash})`);
    } else {
      freshMint = false;
      log(`${target.role} already holds ${line.balance} ${target.asset.getCode()}; skipping mint`);
    }
  }

  // 5) Assert balances on a fresh setup.
  if (freshMint) {
    const checks: Array<[keyof typeof holders, Asset, string]> = [
      ["borrower", TBILL, "500000.0000000"],
      ["lender", TBILL, "100000.0000000"],
      ["lender", TUSDC, "1000000.0000000"],
      ["feeRecipient", TUSDC, "10000.0000000"],
      ["borrower", TUSDC, "5000.0000000"],
    ];
    for (const [role, asset, expected] of checks) {
      const account = await loadAccount(holders[role].publicKey());
      const line = trustlineBalance(account, asset);
      if (Number(line.balance) !== Number(expected)) {
        throw new Error(
          `balance mismatch for ${role} ${asset.getCode()}: expected ${expected}, got ${line?.balance}`,
        );
      }
    }
    log("balances match docs/05 §7");
  }

  manifest.deployedAt = manifest.deployedAt ?? new Date().toISOString();
  writeManifest(manifest);
  log("Wrote assets and roles to deployments/testnet.json");
}

main().catch((err) => {
  console.error(err.message ?? err);
  process.exit(1);
});
