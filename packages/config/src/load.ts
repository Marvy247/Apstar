/**
 * Node-only helpers to locate and load deployments/testnet.json at build time.
 * No network calls.
 */
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { parseDeployment, type Deployment } from './deployment'

/** Candidate manifest locations relative to the current working directory. */
export function manifestCandidates(cwd = process.cwd()): string[] {
  const fromEnv = process.env.APSTAR_MANIFEST_PATH
  return [
    ...(fromEnv ? [resolve(fromEnv)] : []),
    resolve(cwd, 'deployments/testnet.json'),
    resolve(cwd, '../../deployments/testnet.json'),
    resolve(cwd, '../deployments/testnet.json'),
  ]
}

export function findManifestPath(cwd = process.cwd()): string | null {
  for (const candidate of manifestCandidates(cwd)) {
    if (existsSync(candidate)) return candidate
  }
  return null
}

/** Load and validate the manifest. Throws with a readable message when missing or invalid. */
export function loadDeployment(path?: string): Deployment {
  const resolved = path ? resolve(path) : findManifestPath()
  if (!resolved || !existsSync(resolved)) {
    throw new Error(
      'Deployment manifest not found. Expected deployments/testnet.json (run pnpm deploy-testnet or set APSTAR_MANIFEST_PATH).',
    )
  }
  let raw: unknown
  try {
    raw = JSON.parse(readFileSync(resolved, 'utf8'))
  } catch (err) {
    throw new Error(`Deployment manifest ${resolved} is not valid JSON: ${(err as Error).message}`)
  }
  return parseDeployment(raw)
}
