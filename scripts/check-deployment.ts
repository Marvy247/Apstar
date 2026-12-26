// Validates deployments/testnet.json (docs/10 §5) and compares wasm hashes with
// the local build. Exits non-zero on any mismatch.

import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { StrKey } from "@stellar/stellar-sdk";
import { formatDeploymentIssues, deploymentSchema } from "../packages/config/src/deployment.ts";
import { NETWORK, ROOT, loadEnv, log, readManifest } from "./lib/common.ts";

loadEnv();
const failures: string[] = [];

function check(ok: boolean, label: string, detail: string): void {
  if (ok) log(`  ok   ${label}`);
  else {
    log(`  FAIL ${label}: ${detail}`);
    failures.push(`${label}: ${detail}`);
  }
}

function isHex64(value: unknown): value is string {
  return typeof value === "string" && /^[0-9a-f]{64}$/.test(value);
}

function sha256File(path: string): string | null {
  if (!existsSync(path)) return null;
  return createHash("sha256").update(readFileSync(path)).digest("hex");
}

function main(): void {
  const manifest = readManifest();
  const parsedManifest = deploymentSchema.safeParse(manifest);
  if (parsedManifest.success) {
    log("  ok   manifest matches the zod schema in packages/config");
  } else {
    for (const issue of formatDeploymentIssues(parsedManifest.error)) {
      log(`  FAIL manifest schema: ${issue}`);
      failures.push(`manifest schema: ${issue}`);
    }
  }
  check(manifest.network === NETWORK, "network is testnet", String(manifest.network));
  check(
    manifest.networkPassphrase === "Test SDF Network ; September 2015",
    "network passphrase",
    String(manifest.networkPassphrase),
  );
  check(!Number.isNaN(Date.parse(manifest.deployedAt ?? "")), "deployedAt is ISO time", String(manifest.deployedAt));

  for (const [role, value] of Object.entries(manifest.roles ?? {})) {
    check(
      StrKey.isValidEd25519PublicKey(value as string),
      `role ${role} is a G address`,
      String(value),
    );
  }

  const assets = manifest.assets ?? {};
  for (const code of ["TBILL", "TUSDC"]) {
    const a = assets[code];
    check(!!a, `${code} in manifest`, "missing");
    if (!a) continue;
    check(StrKey.isValidEd25519PublicKey(a.issuer), `${code} issuer G address`, String(a.issuer));
    check(StrKey.isValidContract(a.sac), `${code} SAC C address`, String(a.sac));
  }
  if (assets.TBILL) check(assets.TBILL.flags === 11, "TBILL flags = 11", String(assets.TBILL.flags));
  if (assets.TUSDC) check(assets.TUSDC.flags === 0, "TUSDC flags = 0", String(assets.TUSDC.flags));

  const wasmDir = resolve(ROOT, "target/wasm32v1-none/release");
  const contractChecks: Array<[string, string]> = [
    ["desk", "apstar_desk.wasm"],
    ["oracle", "apstar_oracle.wasm"],
  ];
  for (const [name, wasmName] of contractChecks) {
    const c = manifest.contracts?.[name];
    check(!!c, `contracts.${name} in manifest`, "missing");
    if (!c) continue;
    check(StrKey.isValidContract(c.id), `contracts.${name}.id is a C address`, String(c.id));
    check(isHex64(c.wasmHash), `contracts.${name}.wasmHash is 64 hex`, String(c.wasmHash));
    check(
      typeof c.deployTx === "string" && c.deployTx.length > 0,
      `contracts.${name}.deployTx present`,
      String(c.deployTx),
    );
    const local = sha256File(resolve(wasmDir, wasmName));
    if (local) {
      check(local === c.wasmHash, `contracts.${name}.wasmHash matches local build`, `${local} != ${c.wasmHash}`);
    } else {
      log(`  note local ${wasmName} not built; skipped hash comparison`);
    }
  }

  const setupTxs = manifest.setupTxs ?? {};
  for (const [key, value] of Object.entries(setupTxs)) {
    check(isHex64(value), `setupTxs.${key} is 64 hex`, String(value));
  }
  if (manifest.assets?.TBILL?.sacDeployTx) {
    check(isHex64(manifest.assets.TBILL.sacDeployTx), "assets.TBILL.sacDeployTx is 64 hex", String(manifest.assets.TBILL.sacDeployTx));
  }
  if (manifest.assets?.TUSDC?.sacDeployTx) {
    check(isHex64(manifest.assets.TUSDC.sacDeployTx), "assets.TUSDC.sacDeployTx is 64 hex", String(manifest.assets.TUSDC.sacDeployTx));
  }

  if (manifest.contracts?.oracle?.id) {
    check(
      manifest.feeds?.demo?.oracle === manifest.contracts.oracle.id,
      "feeds.demo.oracle matches contracts.oracle.id",
      String(manifest.feeds?.demo?.oracle),
    );
  } else {
    check(false, "feeds.demo.oracle", "oracle contract missing");
  }

  const params = manifest.params ?? {};
  for (const key of [
    "feeBps",
    "maxNavAgeSecs",
    "graceSecs",
    "marginDeadlineSecs",
    "holdTimeoutSecs",
    "minAccrualSecs",
  ]) {
    check(typeof params[key] === "number" && params[key] >= 0, `params.${key}`, String(params[key]));
  }

  if (failures.length > 0) {
    log(`\n${failures.length} deployment check(s) failed.`);
    process.exit(1);
  }
  log("\ndeployments/testnet.json is valid.");
}

main();
