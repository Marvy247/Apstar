/**
 * Network configuration (docs/01-architecture.md §5.3 and §9).
 * Only testnet is supported during the hackathon; mainnet values exist so the
 * app can refuse to run on them with a clear message.
 */

export type NetworkName = 'testnet' | 'mainnet'

export interface NetworkConfig {
  name: NetworkName
  label: string
  passphrase: string
  rpcUrl: string
  horizonUrl: string
  explorerUrl: string
  supported: boolean
}

export const NETWORKS: Record<NetworkName, NetworkConfig> = {
  testnet: {
    name: 'testnet',
    label: 'Testnet',
    passphrase: 'Test SDF Network ; September 2015',
    rpcUrl: 'https://soroban-testnet.stellar.org',
    horizonUrl: 'https://horizon-testnet.stellar.org',
    explorerUrl: 'https://stellar.expert/explorer/testnet',
    supported: true,
  },
  mainnet: {
    name: 'mainnet',
    label: 'Mainnet',
    passphrase: 'Public Global Stellar Network ; September 2015',
    rpcUrl: '',
    horizonUrl: 'https://horizon.stellar.org',
    explorerUrl: 'https://stellar.expert/explorer/public',
    supported: false,
  },
}

export function isNetworkName(value: string): value is NetworkName {
  return value === 'testnet' || value === 'mainnet'
}

export function getNetwork(name: string): NetworkConfig {
  if (!isNetworkName(name)) throw new Error(`Unknown Stellar network "${name}". Expected "testnet" or "mainnet".`)
  return NETWORKS[name]
}

export function assertNetworkAllowed(name: string): NetworkConfig {
  const network = getNetwork(name)
  if (!network.supported) {
    throw new Error(
      `Network "${name}" is not enabled for Apstar: only testnet is supported in this build (mainnet requires an audit and an explicit config change).`,
    )
  }
  return network
}

export function explorerTxUrl(network: string, txHash: string): string {
  return `${getNetwork(network).explorerUrl}/tx/${txHash}`
}

export function explorerContractUrl(network: string, contractId: string): string {
  return `${getNetwork(network).explorerUrl}/contract/${contractId}`
}

export function explorerAccountUrl(network: string, accountId: string): string {
  return `${getNetwork(network).explorerUrl}/account/${accountId}`
}
