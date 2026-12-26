/**
 * Canonical contract reads via simulation using the generated bindings
 * (AP-020). Read-only: the source account is a public key from the manifest.
 */
import { loadDeployment, getNetwork } from '@apstar/config'
import { withRpcRetry } from './rpc'
import { Client as DeskClient } from '@apstar/bindings-desk'
import { Client as OracleClient } from '@apstar/bindings-oracle'
import { Client as TokenClient } from '@apstar/bindings-tbill'
import type {
  Offer as BoundOffer,
  Quote as BoundQuote,
  Trade as BoundTrade,
} from '@apstar/bindings-desk'

function options() {
  const manifest = loadDeployment()
  const network = getNetwork('testnet')
  const rpcUrl = process.env.RPC_URL || network.rpcUrl
  return {
    manifest,
    base: {
      networkPassphrase: network.passphrase,
      rpcUrl,
      publicKey: process.env.INDEXER_SOURCE || manifest.roles.deployer,
    },
  }
}

const clientCache = new Map<string, unknown>()
function cachedClient<T>(key: string, make: () => T): T {
  if (!clientCache.has(key)) clientCache.set(key, make())
  return clientCache.get(key) as T
}

function deskClient() {
  const { manifest, base } = options()
  return cachedClient(`desk:${base.rpcUrl}:${base.publicKey}:${manifest.contracts.desk.id}`, () =>
    new DeskClient({ ...base, contractId: manifest.contracts.desk.id }),
  )
}

function oracleClient() {
  const { manifest, base } = options()
  return cachedClient(`oracle:${base.rpcUrl}:${base.publicKey}:${manifest.contracts.oracle.id}`, () =>
    new OracleClient({ ...base, contractId: manifest.contracts.oracle.id }),
  )
}

export async function readOffer(offerId: bigint): Promise<BoundOffer | null> {
  const tx = await withRpcRetry(() => deskClient().get_offer({ offer_id: offerId }))
  return tx.result ?? null
}

export async function readTrade(tradeId: bigint): Promise<BoundTrade | null> {
  const tx = await withRpcRetry(() => deskClient().get_trade({ trade_id: tradeId }))
  return tx.result ?? null
}

export async function readQuote(tradeId: bigint): Promise<BoundQuote | null> {
  const tx = await withRpcRetry(() => deskClient().quote({ trade_id: tradeId }))
  return tx.result ?? null
}

export async function readNav(): Promise<{ price: bigint; timestamp: bigint } | null> {
  const { manifest } = options()
  const asset = manifest.feeds.demo.asset
  const symbol =
    'other' in asset
      ? asset.other
      : 'Other' in asset
        ? asset.Other
        : 'stellar' in asset
          ? asset.stellar
          : asset.Stellar
  const tx = await withRpcRetry(() => oracleClient().lastprice({ asset: { tag: 'Other', values: [symbol] } }))
  const result = tx.result
  if (!result) return null
  return { price: BigInt(result.price), timestamp: BigInt(result.timestamp) }
}

export async function readDeskStats() {
  const tx = await withRpcRetry(() => deskClient().stats())
  return tx.result
}

export type { BoundOffer, BoundQuote, BoundTrade }

/** SEP-41/SAC balance read for either demo token (same interface). */
export async function readTokenBalance(tokenId: string, address: string): Promise<bigint> {
  const { base } = options()
  const client = cachedClient(`token:${base.rpcUrl}:${base.publicKey}:${tokenId}`, () =>
    new TokenClient({ ...base, contractId: tokenId }),
  )
  const tx = await withRpcRetry(() => client.balance({ id: address }))
  return BigInt(tx.result ?? 0n)
}

/** SAC authorized() read; false when the issuer has revoked or never allowed the holder. */
export async function readTokenAuthorized(tokenId: string, address: string): Promise<boolean> {
  const { base } = options()
  const client = cachedClient(`token:${base.rpcUrl}:${base.publicKey}:${tokenId}`, () =>
    new TokenClient({ ...base, contractId: tokenId }),
  )
  const tx = await withRpcRetry(() => client.authorized({ id: address }))
  return Boolean(tx.result)
}
