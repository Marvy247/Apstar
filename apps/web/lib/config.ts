/**
 * Build-time configuration for the web app (AP-004).
 * Loads deployments/testnet.json, merges NEXT_PUBLIC_* overrides and exposes
 * typed values. Server-only: do not import from a client component.
 */
import {
  NETWORKS,
  clientEnvSchema,
  configProblems,
  getNetwork,
  loadDeployment,
  type ClientEnv,
  type Deployment,
  type NetworkName,
} from '@apstar/config'

function loadManifestSafe(): { deployment: Deployment | null; error: string | null } {
  try {
    return { deployment: loadDeployment(), error: null }
  } catch (err) {
    return { deployment: null, error: (err as Error).message }
  }
}

const manifestResult = loadManifestSafe()
const deployment = manifestResult.deployment
const envResult = clientEnvSchema.safeParse(process.env)
const env: Partial<ClientEnv> = envResult.success ? envResult.data : {}

const networkName: NetworkName = env.NEXT_PUBLIC_NETWORK ?? (deployment?.network as NetworkName | undefined) ?? 'testnet'
const network = NETWORKS[networkName]
const dataSource: 'fixture' | 'chain' = env.NEXT_PUBLIC_DATA_SOURCE ?? 'fixture'

export const APP_CONFIG = {
  network: networkName,
  networkLabel: network.label,
  networkPassphrase: network.passphrase,
  rpcUrl: env.NEXT_PUBLIC_RPC_URL ?? network.rpcUrl,
  horizonUrl: env.NEXT_PUBLIC_HORIZON_URL ?? network.horizonUrl,
  explorerUrl: network.explorerUrl,
  dataSource,
  siteUrl: env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000',
  deskId: env.NEXT_PUBLIC_DESK_ID ?? deployment?.contracts.desk.id ?? null,
  oracleId: env.NEXT_PUBLIC_ORACLE_ID ?? deployment?.contracts.oracle.id ?? null,
  tbillSac: env.NEXT_PUBLIC_TBILL_SAC ?? deployment?.assets.TBILL.sac ?? null,
  tusdcSac: env.NEXT_PUBLIC_TUSDC_SAC ?? deployment?.assets.TUSDC.sac ?? null,
  tbillCode: env.NEXT_PUBLIC_TBILL_CODE ?? deployment?.assets.TBILL.code ?? 'TBILL',
  tusdcCode: env.NEXT_PUBLIC_TUSDC_CODE ?? deployment?.assets.TUSDC.code ?? 'TUSDC',
  issuerAddress: env.NEXT_PUBLIC_ISSUER_ADDRESS ?? deployment?.roles.issuer ?? null,
  roles: deployment?.roles ?? null,
  params: deployment?.params ?? null,
  deployedAt: deployment?.deployedAt ?? null,
  deployLedger: deployment?.deployLedger ?? null,
  manifest: deployment,
  manifestError: manifestResult.error,
  envErrors: envResult.success ? [] : envResult.error.issues.map((issue) => `${issue.path.join('.') || 'env'}: ${issue.message}`),
} as const

export type AppConfig = typeof APP_CONFIG

/** Resolve a network name to its config (throws for unknown names). */
export function appNetwork(name: string = APP_CONFIG.network) {
  return getNetwork(name)
}

/**
 * Fail fast with one clear error that lists every missing/invalid key.
 * Called from the root layout (the app shell). Fixture mode needs no chain IDs;
 * chain mode requires NEXT_PUBLIC_DESK_ID, ORACLE_ID, TBILL_SAC and TUSDC_SAC.
 */
export function assertConfig(): void {
  const problems = configProblems(process.env, deployment !== null)
  if (problems.length === 0) return
  const unique = [...new Set(problems)]
  throw new Error(
    `Apstar configuration error. Fix these keys before building:\n${unique.map((p) => `  - ${p}`).join('\n')}`,
  )
}
