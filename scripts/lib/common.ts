// Shared helpers for the Apstar testnet setup scripts.
// Run from the repository root (pnpm scripts do this). Never prints secrets.

import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { Keypair, Networks } from "@stellar/stellar-sdk";

export const ROOT = process.cwd();
export const MANIFEST_PATH = resolve(ROOT, "deployments/testnet.json");
export const NETWORK = "testnet";
export const NETWORK_PASSPHRASE = Networks.TESTNET;

export const ROLE_ENV = {
  deployer: "DEPLOYER_SECRET",
  issuer: "ISSUER_SECRET",
  cashIssuer: "CASH_ISSUER_SECRET",
  lender: "LENDER_SECRET",
  borrower: "BORROWER_SECRET",
  feeRecipient: "FEE_RECIPIENT_SECRET",
} as const;

export type Role = keyof typeof ROLE_ENV;

const CLI_SUFFIX: Record<Role, string> = {
  deployer: "deployer",
  issuer: "issuer",
  cashIssuer: "cashissuer",
  lender: "lender",
  borrower: "borrower",
  feeRecipient: "fees",
};

export function cliKey(role: Role): string {
  return `${process.env.APSTAR_KEY_PREFIX ?? "apstar-"}${CLI_SUFFIX[role]}`;
}

export const ROLE_LABEL: Record<Role, string> = {
  deployer: "deployer",
  issuer: "issuer",
  cashIssuer: "cashIssuer",
  lender: "lender",
  borrower: "borrower",
  feeRecipient: "feeRecipient",
};

export function loadEnv(path = resolve(ROOT, ".env.local")): void {
  if (!existsSync(path)) return;
  for (const line of readFileSync(path, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const idx = trimmed.indexOf("=");
    if (idx < 0) continue;
    const key = trimmed.slice(0, idx).trim();
    let value = trimmed.slice(idx + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (process.env[key] === undefined) process.env[key] = value;
  }
}

export function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable ${name}. Copy .env.example to .env.local.`);
  return value;
}

export function envOr(name: string, fallback: string): string {
  return process.env[name] || fallback;
}

export function horizonUrl(): string {
  return envOr("HORIZON_URL", "https://horizon-testnet.stellar.org");
}

export function rpcUrl(): string {
  return envOr("RPC_URL", "https://soroban-testnet.stellar.org");
}

export function keypairFor(role: Role): Keypair {
  return Keypair.fromSecret(requireEnv(ROLE_ENV[role]));
}

export function publicKeyFor(role: Role): string {
  return keypairFor(role).publicKey();
}

export function allRoles(): Record<Role, { publicKey: string; secretEnv: string }> {
  const out = {} as Record<Role, { publicKey: string; secretEnv: string }>;
  for (const role of Object.keys(ROLE_ENV) as Role[]) {
    out[role] = { publicKey: keypairFor(role).publicKey(), secretEnv: ROLE_ENV[role] };
  }
  return out;
}

export function readManifest(): any {
  if (!existsSync(MANIFEST_PATH)) return {};
  return JSON.parse(readFileSync(MANIFEST_PATH, "utf8"));
}

export function writeManifest(manifest: any): void {
  mkdirSync(dirname(MANIFEST_PATH), { recursive: true });
  writeFileSync(MANIFEST_PATH, `${JSON.stringify(manifest, null, 2)}\n`);
}

export function baseManifest(): any {
  return {
    network: NETWORK,
    networkPassphrase: NETWORK_PASSPHRASE,
    params: {
      feeBps: 1000,
      maxNavAgeSecs: 129600,
      graceSecs: 60,
      marginDeadlineSecs: 3600,
      holdTimeoutSecs: 2592000,
      minAccrualSecs: 86400,
    },
    feeds: {
      production: {
        provider: "RedStone/Reflector",
        verified: false,
        note: "resolve and verify before use",
      },
    },
  };
}

export function run(cmd: string, args: string[], cwd = ROOT): string {
  try {
    return execFileSync(cmd, args, {
      cwd,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
      maxBuffer: 20 * 1024 * 1024,
    });
  } catch (err: any) {
    const stderr = (err?.stderr ?? "").toString().trim();
    const stdout = (err?.stdout ?? "").toString().trim();
    throw new Error(`${cmd} ${args.join(" ")} failed: ${stderr || stdout || err.message}`);
  }
}

/** Run a Stellar CLI contract invoke and return trimmed stdout lines. */
export function stellarInvoke(
  contractId: string,
  source: Role,
  fn: string,
  args: string[],
): string {
  return run("stellar", [
    "contract",
    "invoke",
    "--id",
    contractId,
    "--source",
    cliKey(source),
    "--network",
    NETWORK,
    "--",
    fn,
    ...args,
  ]).trim();
}

export function stellarRead(
  contractId: string,
  fn: string,
  args: string[] = [],
  source: Role = "deployer",
): string {
  return run("stellar", [
    "contract",
    "invoke",
    "--id",
    contractId,
    "--source",
    cliKey(source),
    "--network",
    NETWORK,
    "--",
    fn,
    ...args,
  ]).trim();
}

export function parseCliJson(output: string): any {
  const start = output.search(/[\[{]/);
  if (start < 0) return output.trim();
  const text = output.slice(start).trim();
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

export function log(message: string): void {
  console.log(message);
}

export async function sleep(ms: number): Promise<void> {
  await new Promise((resolvePromise) => setTimeout(resolvePromise, ms));
}

/** Retries transient network failures (Horizon fetch errors) with backoff. */
export async function withRetry<T>(label: string, fn: () => Promise<T>, attempts = 5): Promise<T> {
  let lastError: any;
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      return await fn();
    } catch (err: any) {
      lastError = err;
      const status = err?.response?.status;
      if (typeof status === "number" && status >= 400 && status < 500) throw err;
      if (attempt < attempts) {
        log(`  retry ${attempt}/${attempts - 1}: ${label} failed (${err?.message ?? err})`);
        await sleep(1000 * 2 ** (attempt - 1));
      }
    }
  }
  throw lastError;
}
