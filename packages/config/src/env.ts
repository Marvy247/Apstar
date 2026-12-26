/**
 * Environment parsing for client (NEXT_PUBLIC_*) and server variables
 * (docs/01-architecture.md §9.1). Empty strings are treated as unset.
 */
import { z } from 'zod'

const emptyToUndefined = (value: unknown) =>
  typeof value === 'string' && value.trim() === '' ? undefined : value

const optionalString = z.preprocess(emptyToUndefined, z.string().optional())
const optionalStrkey = z.preprocess(
  emptyToUndefined,
  z
    .string()
    .regex(/^[GC][A-Z2-7]{55}$/, 'expected a G... or C... Stellar address')
    .optional(),
)
const optionalUrl = z.preprocess(emptyToUndefined, z.string().url().optional())
const optionalDigits = z.preprocess(
  emptyToUndefined,
  z
    .string()
    .regex(/^\d+$/, 'expected a non-negative integer')
    .transform((v) => Number(v))
    .optional(),
)

export const clientEnvSchema = z.object({
  NEXT_PUBLIC_NETWORK: z.preprocess(emptyToUndefined, z.enum(['testnet', 'mainnet']).default('testnet')),
  NEXT_PUBLIC_RPC_URL: optionalUrl,
  NEXT_PUBLIC_HORIZON_URL: optionalUrl,
  NEXT_PUBLIC_DATA_SOURCE: z.preprocess(emptyToUndefined, z.enum(['fixture', 'chain']).default('fixture')),
  NEXT_PUBLIC_SITE_URL: optionalUrl,
  NEXT_PUBLIC_DESK_ID: optionalStrkey,
  NEXT_PUBLIC_ORACLE_ID: optionalStrkey,
  NEXT_PUBLIC_TBILL_SAC: optionalStrkey,
  NEXT_PUBLIC_TUSDC_SAC: optionalStrkey,
  NEXT_PUBLIC_TBILL_CODE: optionalString,
  NEXT_PUBLIC_TUSDC_CODE: optionalString,
  NEXT_PUBLIC_ISSUER_ADDRESS: optionalStrkey,
})

export type ClientEnv = z.infer<typeof clientEnvSchema>

export const serverEnvSchema = z.object({
  DATABASE_URL: optionalString,
  CRON_SECRET: optionalString,
  INDEXER_START_LEDGER: optionalDigits,
  INDEXER_SOURCE: optionalStrkey,
  REDSTONE_MAINNET_FEED: optionalStrkey,
  EVIDENCE_PATH: z.preprocess(emptyToUndefined, z.string().default('../../evidence/evidence.json')),
  HORIZON_URL: optionalUrl,
  RPC_URL: optionalUrl,
})

export type ServerEnv = z.infer<typeof serverEnvSchema>

type EnvSource = Record<string, string | undefined>

/** Parse client env; throws ZodError on invalid values. Defaults are applied for unset keys. */
export function parseClientEnv(source: EnvSource = process.env): ClientEnv {
  return clientEnvSchema.parse(source)
}

/** Parse server env; throws ZodError on invalid values. */
export function parseServerEnv(source: EnvSource = process.env): ServerEnv {
  return serverEnvSchema.parse(source)
}

export type ConfigSource = EnvSource

/**
 * Return a single list of missing/invalid keys for the runtime configuration.
 * Fixture mode needs no chain IDs; chain mode requires the four public IDs.
 * See docs/01-architecture.md §9.1 and AP-004.
 */
export function configProblems(source: EnvSource = process.env, manifestPresent = true): string[] {
  const problems: string[] = []
  const parsed = clientEnvSchema.safeParse(source)
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      problems.push(`${issue.path.join('.') || 'env'}: ${issue.message}`)
    }
  }
  const dataSource = (parsed.success ? parsed.data.NEXT_PUBLIC_DATA_SOURCE : undefined) ?? source.NEXT_PUBLIC_DATA_SOURCE ?? 'fixture'
  if (dataSource === 'chain') {
    for (const key of [
      'NEXT_PUBLIC_DESK_ID',
      'NEXT_PUBLIC_ORACLE_ID',
      'NEXT_PUBLIC_TBILL_SAC',
      'NEXT_PUBLIC_TUSDC_SAC',
    ] as const) {
      if (!source[key] || source[key]!.trim() === '') problems.push(`Missing ${key}`)
    }
    if (!manifestPresent) problems.push('Missing deployment manifest (deployments/testnet.json)')
  }
  const network = (parsed.success ? parsed.data.NEXT_PUBLIC_NETWORK : undefined) ?? source.NEXT_PUBLIC_NETWORK ?? 'testnet'
  if (network === 'mainnet') {
    problems.push('Network mainnet is not enabled: only testnet is supported')
  }
  return problems
}
