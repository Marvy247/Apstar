/**
 * Client-side action builders (AP-042). Each builder constructs and simulates
 * the contract call with the generated bindings; the wallet only signs.
 */
import type { AssembledTransaction } from '@stellar/stellar-sdk/contract'
import { PUBLIC_CHAIN } from './public-config'

type BaseClientOptions = {
  contractId: string
  networkPassphrase: string
  rpcUrl: string
  publicKey: string
}

function clientOptions(contractId: string, publicKey: string): BaseClientOptions {
  return {
    contractId,
    networkPassphrase: PUBLIC_CHAIN.networkPassphrase,
    rpcUrl: PUBLIC_CHAIN.rpcUrl,
    publicKey,
  }
}

export type DeskAction =
  | {
      kind: 'postOffer'
      principalMax: bigint
      minFill: bigint
      rateBps: number
      haircutBps: number
      termSecs: number
      expiryTs: number
    }
  | { kind: 'cancelOffer'; offerId: bigint }
  | { kind: 'open'; offerId: bigint; principal: bigint }
  | { kind: 'close'; tradeId: bigint }
  | { kind: 'marginCall'; tradeId: bigint }
  | { kind: 'topUp'; tradeId: bigint; amount: bigint }
  | { kind: 'claimDefault'; tradeId: bigint }
  | { kind: 'releaseHold'; tradeId: bigint; index: number }
  | { kind: 'roll'; tradeId: bigint; lender: string; newRateBps: number; newTermSecs: number }

export async function assembleDeskAction(action: DeskAction, address: string): Promise<AssembledTransaction<unknown>> {
  const { Client } = await import('@apstar/bindings-desk')
  const client = new Client(clientOptions(PUBLIC_CHAIN.deskId, address))
  switch (action.kind) {
    case 'postOffer':
      return client.post_offer({
        maker: address,
        cash_token: PUBLIC_CHAIN.tusdcSac,
        collateral_token: PUBLIC_CHAIN.tbillSac,
        principal_max: action.principalMax,
        min_fill: action.minFill,
        rate_bps: action.rateBps,
        haircut_bps: action.haircutBps,
        term_secs: BigInt(action.termSecs),
        expiry_ts: BigInt(action.expiryTs),
      })
    case 'cancelOffer':
      return client.cancel_offer({ maker: address, offer_id: action.offerId })
    case 'open':
      return client.open({ borrower: address, offer_id: action.offerId, principal: action.principal })
    case 'close':
      return client.close({ borrower: address, trade_id: action.tradeId })
    case 'marginCall':
      return client.margin_call({ lender: address, trade_id: action.tradeId })
    case 'topUp':
      return client.top_up({ borrower: address, trade_id: action.tradeId, amount: action.amount })
    case 'claimDefault':
      return client.claim_default({ lender: address, trade_id: action.tradeId })
    case 'releaseHold':
      return client.release_hold({ trade_id: action.tradeId, index: action.index })
    case 'roll':
      return client.roll({
        borrower: address,
        lender: action.lender,
        trade_id: action.tradeId,
        new_rate_bps: action.newRateBps,
        new_term_secs: BigInt(action.newTermSecs),
      })
  }
}

export type IssuerAction =
  | { kind: 'publishNav'; price: bigint; timestamp: number }
  | { kind: 'authorizeCollateral'; address: string; authorize: boolean }

export async function assembleIssuerAction(action: IssuerAction, address: string): Promise<AssembledTransaction<unknown>> {
  if (action.kind === 'publishNav') {
    const { Client } = await import('@apstar/bindings-oracle')
    const client = new Client(clientOptions(PUBLIC_CHAIN.oracleId, address))
    return client.set_price({
      admin: address,
      asset: { tag: 'Other', values: ['TBILL'] },
      price: action.price,
      timestamp: BigInt(action.timestamp),
    })
  }
  const { Client } = await import('@apstar/bindings-tbill')
  const client = new Client(clientOptions(PUBLIC_CHAIN.tbillSac, address))
  return client.set_authorized({ id: action.address, authorize: action.authorize })
}
