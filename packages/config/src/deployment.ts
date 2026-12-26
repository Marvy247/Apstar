/**
 * Deployment manifest schema (docs/10-deployment-runbook.md §5) and the zod
 * validation used by scripts/check-deployment.ts and the web app.
 */
import { z } from 'zod'

export const accountAddressSchema = z
  .string()
  .regex(/^G[A-Z2-7]{55}$/, 'expected a G... Stellar account address')
export const contractAddressSchema = z
  .string()
  .regex(/^C[A-Z2-7]{55}$/, 'expected a C... Stellar contract address')
export const txHashSchema = z.string().regex(/^[0-9a-f]{64}$/, 'expected a 64-character lowercase hex transaction hash')
export const wasmHashSchema = z.string().regex(/^[0-9a-f]{64}$/, 'expected a 64-character lowercase hex wasm hash')

const nonNegativeInt = z.number().int().nonnegative()

export const manifestAssetSchema = z.object({
  code: z.string().min(1),
  issuer: accountAddressSchema,
  sac: contractAddressSchema,
  flags: nonNegativeInt,
  decimals: z.number().int().min(0).max(18),
  sacDeployTx: txHashSchema.optional(),
})

export const manifestContractSchema = z.object({
  id: contractAddressSchema,
  alias: z.string().min(1),
  wasmHash: wasmHashSchema,
  deployTx: txHashSchema,
})

export const manifestParamsSchema = z.object({
  feeBps: nonNegativeInt,
  maxNavAgeSecs: nonNegativeInt,
  graceSecs: nonNegativeInt,
  marginDeadlineSecs: nonNegativeInt,
  holdTimeoutSecs: nonNegativeInt,
  minAccrualSecs: nonNegativeInt,
})

export const manifestRolesSchema = z.object({
  issuer: accountAddressSchema,
  cashIssuer: accountAddressSchema,
  deployer: accountAddressSchema,
  lender: accountAddressSchema,
  borrower: accountAddressSchema,
  feeRecipient: accountAddressSchema,
})

const feedAssetSchema = z.union([
  z.object({ other: z.string().min(1) }),
  z.object({ Other: z.string().min(1) }),
  z.object({ stellar: contractAddressSchema }),
  z.object({ Stellar: contractAddressSchema }),
])

export const manifestFeedsSchema = z.object({
  demo: z.object({
    oracle: contractAddressSchema,
    asset: feedAssetSchema,
    decimals: z.number().int().min(0).max(30),
    resolution: nonNegativeInt,
  }),
  production: z
    .object({
      provider: z.string().min(1),
      verified: z.boolean(),
      note: z.string().optional(),
    })
    .optional(),
})

export const deploymentSchema = z.object({
  network: z.literal('testnet'),
  networkPassphrase: z.literal('Test SDF Network ; September 2015'),
  deployedAt: z.string().refine((v) => !Number.isNaN(Date.parse(v)), 'expected an ISO timestamp').optional(),
  deployLedger: nonNegativeInt.optional(),
  contracts: z.object({
    desk: manifestContractSchema,
    oracle: manifestContractSchema,
  }),
  assets: z.object({
    TBILL: manifestAssetSchema,
    TUSDC: manifestAssetSchema,
  }),
  roles: manifestRolesSchema,
  params: manifestParamsSchema,
  feeds: manifestFeedsSchema,
  mintTxs: z.record(z.string(), txHashSchema).optional(),
  /** Optional setup transaction hashes (flags, trustlines, registrations, ...). */
  setupTxs: z.record(z.string(), txHashSchema).optional(),
})

export type ManifestAsset = z.infer<typeof manifestAssetSchema>
export type ManifestContract = z.infer<typeof manifestContractSchema>
export type ManifestParams = z.infer<typeof manifestParamsSchema>
export type ManifestRoles = z.infer<typeof manifestRolesSchema>
export type Deployment = z.infer<typeof deploymentSchema>

/** Validate an unknown JSON value as the deployment manifest. Throws ZodError on failure. */
export function parseDeployment(raw: unknown): Deployment {
  return deploymentSchema.parse(raw)
}

export function formatDeploymentIssues(error: z.ZodError): string[] {
  return error.issues.map((issue) => `${issue.path.join('.') || '(root)'}: ${issue.message}`)
}
