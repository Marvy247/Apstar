import { describe, expect, it } from 'vitest'
import { deploymentSchema, parseDeployment } from './deployment'
import { configProblems, parseClientEnv, parseServerEnv } from './env'
import { assertNetworkAllowed, explorerTxUrl, getNetwork, NETWORKS } from './networks'
import { findManifestPath, loadDeployment } from './load'

const TX = 'a'.repeat(64)
const G = 'GBXKRVVE2VU63DMK34XNGPSDU4IFDZ34L3SJBF4ZNJH74UILCSJOIUYV'
const G2 = 'GDYYUU6ZPESM7BF7WVW6RF5KOLCFERTBWEKJ6SGTTFX7R5BHSUUS5N3M'
const C = 'CBNGH7APHBJHYG7J7SAO5QLOVYBLF6NDZZ5YRYERDWZX4ORFVPX6O7UY'
const C2 = 'CDH5EF7AG4EB2GSDF7KWXAN6Y4WC755PRJJZ2REYVY2MNXHYXECMXN45'

const manifest = {
  network: 'testnet',
  networkPassphrase: 'Test SDF Network ; September 2015',
  deployedAt: '2026-12-25T23:42:29.902Z',
  deployLedger: 6443697,
  parameters: {},
  params: {
    feeBps: 1000,
    maxNavAgeSecs: 129600,
    graceSecs: 60,
    marginDeadlineSecs: 3600,
    holdTimeoutSecs: 2592000,
    minAccrualSecs: 86400,
  },
  feeds: {
    production: { provider: 'RedStone/Reflector', verified: false, note: 'resolve and verify before use' },
    demo: { oracle: C2, asset: { other: 'TBILL' }, decimals: 14, resolution: 300 },
  },
  roles: { issuer: G, cashIssuer: G2, deployer: G, lender: G, borrower: G2, feeRecipient: G },
  assets: {
    TBILL: { code: 'TBILL', issuer: G, sac: C2, flags: 11, decimals: 7, sacDeployTx: TX },
    TUSDC: { code: 'TUSDC', issuer: G2, sac: C, flags: 0, decimals: 7 },
  },
  contracts: {
    oracle: { id: C2, alias: 'apstar_oracle', wasmHash: TX, deployTx: TX },
    desk: { id: C, alias: 'apstar_desk', wasmHash: TX, deployTx: TX },
  },
  mintTxs: { 'borrower.TBILL': TX },
  setupTxs: { issuerFlags: TX },
}

describe('networks', () => {
  it('exposes the testnet passphrase and endpoints', () => {
    expect(NETWORKS.testnet.passphrase).toBe('Test SDF Network ; September 2015')
    expect(NETWORKS.testnet.rpcUrl).toBe('https://soroban-testnet.stellar.org')
    expect(getNetwork('testnet').horizonUrl).toBe('https://horizon-testnet.stellar.org')
    expect(explorerTxUrl('testnet', TX)).toBe(`https://stellar.expert/explorer/testnet/tx/${TX}`)
  })

  it('rejects unknown networks and disables mainnet', () => {
    expect(() => getNetwork('devnet')).toThrow(/Unknown Stellar network/)
    expect(assertNetworkAllowed('testnet').name).toBe('testnet')
    expect(() => assertNetworkAllowed('mainnet')).toThrow(/not enabled/)
  })
})

describe('deployment schema', () => {
  it('accepts the manifest shape from docs/10 §5', () => {
    const parsed = parseDeployment(manifest)
    expect(parsed.contracts.desk.id).toBe(C)
    expect(parsed.assets.TBILL.flags).toBe(11)
    expect(parsed.setupTxs?.issuerFlags).toBe(TX)
  })

  it('validates the committed deployments/testnet.json', () => {
    const path = findManifestPath()
    expect(path).not.toBeNull()
    const parsed = loadDeployment()
    expect(parsed.network).toBe('testnet')
    expect(parsed.contracts.desk.alias).toBe('apstar_desk')
  })

  it('rejects a malformed address', () => {
    const bad = structuredClone(manifest) as any
    bad.contracts.desk.id = 'not-a-contract'
    expect(deploymentSchema.safeParse(bad).success).toBe(false)
  })

  it('rejects a numeric amount where a hash is expected', () => {
    const bad = structuredClone(manifest) as any
    bad.contracts.desk.wasmHash = 123
    expect(deploymentSchema.safeParse(bad).success).toBe(false)
  })

  it('rejects a missing required section and a wrong passphrase', () => {
    const missing = structuredClone(manifest) as any
    delete missing.assets.TUSDC
    expect(deploymentSchema.safeParse(missing).success).toBe(false)

    const wrongPassphrase = { ...manifest, networkPassphrase: 'Other' }
    expect(deploymentSchema.safeParse(wrongPassphrase).success).toBe(false)
  })
})

describe('environment parsing', () => {
  it('applies defaults and treats empty strings as unset', () => {
    const env = parseClientEnv({
      NEXT_PUBLIC_NETWORK: '',
      NEXT_PUBLIC_DATA_SOURCE: '',
      NEXT_PUBLIC_DESK_ID: '',
      NEXT_PUBLIC_RPC_URL: '',
    })
    expect(env.NEXT_PUBLIC_NETWORK).toBe('testnet')
    expect(env.NEXT_PUBLIC_DATA_SOURCE).toBe('fixture')
    expect(env.NEXT_PUBLIC_DESK_ID).toBeUndefined()
    expect(env.NEXT_PUBLIC_RPC_URL).toBeUndefined()
  })

  it('rejects an invalid address', () => {
    expect(() => parseClientEnv({ NEXT_PUBLIC_DESK_ID: 'bad' })).toThrow()
  })

  it('parses server env and numeric start ledger', () => {
    const env = parseServerEnv({ INDEXER_START_LEDGER: '6443697', DATABASE_URL: 'postgres://user:pass@localhost:5432/apstar' })
    expect(env.INDEXER_START_LEDGER).toBe(6443697)
    expect(env.EVIDENCE_PATH).toBe('../../evidence/evidence.json')
    expect(() => parseServerEnv({ INDEXER_START_LEDGER: 'abc' })).toThrow()
  })

  it('needs no chain IDs in fixture mode', () => {
    expect(configProblems({}, true)).toEqual([])
  })

  it('lists missing NEXT_PUBLIC_DESK_ID in chain mode', () => {
    const problems = configProblems({ NEXT_PUBLIC_DATA_SOURCE: 'chain', NEXT_PUBLIC_ORACLE_ID: C, NEXT_PUBLIC_TBILL_SAC: C, NEXT_PUBLIC_TUSDC_SAC: C }, true)
    expect(problems).toEqual(['Missing NEXT_PUBLIC_DESK_ID'])
  })

  it('passes in chain mode with the four IDs from the manifest', () => {
    const env = {
      NEXT_PUBLIC_DATA_SOURCE: 'chain',
      NEXT_PUBLIC_DESK_ID: C,
      NEXT_PUBLIC_ORACLE_ID: C2,
      NEXT_PUBLIC_TBILL_SAC: C2,
      NEXT_PUBLIC_TUSDC_SAC: C,
    }
    expect(configProblems(env, true)).toEqual([])
  })

  it('reports a missing manifest in chain mode and refuses mainnet', () => {
    expect(
      configProblems(
        {
          NEXT_PUBLIC_DATA_SOURCE: 'chain',
          NEXT_PUBLIC_DESK_ID: C,
          NEXT_PUBLIC_ORACLE_ID: C2,
          NEXT_PUBLIC_TBILL_SAC: C2,
          NEXT_PUBLIC_TUSDC_SAC: C,
        },
        false,
      ),
    ).toEqual(['Missing deployment manifest (deployments/testnet.json)'])
    expect(configProblems({ NEXT_PUBLIC_NETWORK: 'mainnet' }, true)).toEqual(['Network mainnet is not enabled: only testnet is supported'])
  })
})
