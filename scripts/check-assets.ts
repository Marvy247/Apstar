// Verifies the testnet asset setup: issuer flags, trustlines, SAC addresses,
// desk authorization and oracle registration. Exits non-zero on any mismatch.

import { Horizon, StrKey } from "@stellar/stellar-sdk";
import {
  NETWORK,
  horizonUrl,
  keypairFor,
  loadEnv,
  log,
  parseCliJson,
  readManifest,
  run,
  stellarRead,
  withRetry,
} from "./lib/common.ts";

loadEnv();
const horizon = new Horizon.Server(horizonUrl());
const manifest = readManifest();
const failures: string[] = [];

function check(ok: boolean, label: string, detail: string): void {
  if (ok) log(`  ok   ${label}`);
  else {
    log(`  FAIL ${label}: ${detail}`);
    failures.push(`${label}: ${detail}`);
  }
}

function assetLine(account: any, code: string, issuer: string): any | undefined {
  return account.balances.find(
    (b: any) => b.asset_type !== "native" && b.asset_code === code && b.asset_issuer === issuer,
  );
}

async function main(): Promise<void> {
  if (!manifest.assets?.TBILL || !manifest.assets?.TUSDC) {
    throw new Error("deployments/testnet.json has no assets. Run pnpm issue-assets first.");
  }
  const assets = manifest.assets;
  const roles = manifest.roles ?? {};
  const issuerG = assetIssuer(assets.TBILL.issuer, "TBILL");
  const cashIssuerG = assetIssuer(assets.TUSDC.issuer, "TUSDC");

  check(StrKey.isValidEd25519PublicKey(issuerG), "TBILL issuer key", issuerG);
  check(StrKey.isValidEd25519PublicKey(cashIssuerG), "TUSDC issuer key", cashIssuerG);
  check(issuerG === keypairFor("issuer").publicKey(), "manifest issuer matches ISSUER_SECRET", "mismatch");
  check(
    cashIssuerG === keypairFor("cashIssuer").publicKey(),
    "manifest cash issuer matches CASH_ISSUER_SECRET",
    "mismatch",
  );

  const loadAccount = (address: string): Promise<any> =>
    withRetry(`loadAccount ${address.slice(0, 6)}…`, () => horizon.loadAccount(address));
  const issuerAccount: any = await loadAccount(issuerG);
  const f = issuerAccount.flags;
  check(
    f.auth_required === true &&
      f.auth_revocable === true &&
      f.auth_clawback_enabled === true &&
      f.auth_immutable === false,
    "TBILL issuer flags = 11",
    JSON.stringify(f),
  );

  const cashAccount: any = await loadAccount(cashIssuerG);
  const cf = cashAccount.flags;
  check(
    !cf.auth_required && !cf.auth_revocable && !cf.auth_immutable && !cf.auth_clawback_enabled,
    "TUSDC issuer flags = 0",
    JSON.stringify(cf),
  );

  const holderRoles = ["borrower", "lender", "feeRecipient"] as const;
  log("\nTrustlines:");
  for (const role of holderRoles) {
    const addr = roles[role];
    if (!addr || !StrKey.isValidEd25519PublicKey(addr)) {
      check(false, `${role} address`, "missing from manifest");
      continue;
    }
    const account: any = await loadAccount(addr);
    const tbill = assetLine(account, "TBILL", issuerG);
    const tusdc = assetLine(account, "TUSDC", cashIssuerG);
    check(!!tbill, `${role} TBILL trustline`, "missing");
    check(tbill?.is_authorized === true, `${role} TBILL authorized`, JSON.stringify(tbill));
    check(!!tusdc, `${role} TUSDC trustline`, "missing");
    const tbillBal = tbill ? `${tbill.balance} TBILL` : "-";
    const tusdcBal = tusdc ? `${tusdc.balance} TUSDC` : "-";
    log(`       ${role}: ${tbillBal}, ${tusdcBal}`);
  }

  log("\nSAC addresses:");
  for (const [code, expectedIssuer] of [
    ["TBILL", issuerG],
    ["TUSDC", cashIssuerG],
  ] as const) {
    const listed = run("stellar", [
      "contract",
      "id",
      "asset",
      "--network",
      NETWORK,
      "--asset",
      `${code}:${expectedIssuer}`,
    ]).trim();
    const computed = listed.match(/C[A-Z2-7]{55}/)?.[0];
    check(!!computed, `${code} SAC id computed`, listed);
    check(computed === assets[code].sac, `${code} SAC matches manifest`, `${computed} != ${assets[code].sac}`);
  }

  const deskId = manifest.contracts?.desk?.id;
  if (!deskId) {
    log("\nDesk not deployed yet: skipping desk/oracle checks (run pnpm deploy-testnet first).");
  } else {
    log("\nDesk and oracle:");
    check(StrKey.isValidContract(deskId), "desk id is a contract address", deskId);
    try {
      const authorized = stellarRead(assets.TBILL.sac, "authorized", ["--id", deskId]);
      check(authorized.trim() === "true", "desk authorized on TBILL SAC", authorized);
    } catch (err: any) {
      check(false, "desk authorized on TBILL SAC", err.message);
    }
    try {
      const cashCfg = parseCliJson(stellarRead(deskId, "get_cash_config", ["--token", assets.TUSDC.sac]));
      check(!!cashCfg && cashCfg.enabled === true, "TUSDC registered as cash", JSON.stringify(cashCfg));
    } catch (err: any) {
      check(false, "TUSDC registered as cash", err.message);
    }
    try {
      const collCfg = parseCliJson(
        stellarRead(deskId, "get_collateral_config", ["--token", assets.TBILL.sac]),
      );
      check(!!collCfg && collCfg.enabled === true, "TBILL registered as collateral", JSON.stringify(collCfg));
    } catch (err: any) {
      check(false, "TBILL registered as collateral", err.message);
    }

    const oracleId = manifest.contracts?.oracle?.id;
    if (!oracleId) {
      check(false, "oracle id in manifest", "missing");
    } else {
      try {
        const listed = parseCliJson(stellarRead(oracleId, "assets"));
        const names = Array.isArray(listed) ? listed.map((a: any) => JSON.stringify(a)) : [JSON.stringify(listed)];
        check(
          names.some((n: string) => n.includes("TBILL")),
          "TBILL registered on oracle",
          JSON.stringify(listed),
        );
      } catch (err: any) {
        check(false, "TBILL registered on oracle", err.message);
      }
      try {
        const last = parseCliJson(stellarRead(oracleId, "lastprice", ["--asset", '{"Other":"TBILL"}']));
        check(!!last && typeof last.price === "string", "oracle has a TBILL price", JSON.stringify(last));
        if (last) log(`       NAV ${last.price} at ${last.timestamp}`);
      } catch (err: any) {
        check(false, "oracle has a TBILL price", err.message);
      }
    }
  }

  if (failures.length > 0) {
    log(`\n${failures.length} asset check(s) failed.`);
    process.exit(1);
  }
  log("\nAll asset checks passed.");
}

function assetIssuer(issuer: string | undefined, code: string): string {
  if (!issuer) throw new Error(`manifest.assets.${code}.issuer missing`);
  return issuer;
}

main().catch((err) => {
  console.error(err.message ?? err);
  process.exit(1);
});
