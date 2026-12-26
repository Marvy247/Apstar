import { Buffer } from "buffer";
import { Address } from "@stellar/stellar-sdk";
import {
  AssembledTransaction,
  Client as ContractClient,
  ClientOptions as ContractClientOptions,
  MethodOptions,
  Result,
  Spec as ContractSpec,
} from "@stellar/stellar-sdk/contract";
import type {
  u32,
  i32,
  u64,
  i64,
  u128,
  i128,
  u256,
  i256,
  Option,
  Timepoint,
  Duration,
} from "@stellar/stellar-sdk/contract";
export * from "@stellar/stellar-sdk";
export * as contract from "@stellar/stellar-sdk/contract";
export * as rpc from "@stellar/stellar-sdk/rpc";

if (typeof window !== "undefined") {
  //@ts-ignore Buffer exists
  window.Buffer = window.Buffer || Buffer;
}


export const networks = {
  testnet: {
    networkPassphrase: "Test SDF Network ; September 2015",
    contractId: "CAS3GP3O4V6GO5PX33HKMIA65XETAXTTHPKXVS2IHVHXSWWO7MJYL4NO",
  }
} as const


export interface Ids {
  next_offer_id: u64;
  next_trade_id: u64;
}


export interface Hold {
  amount: i128;
  beneficiary: string;
  fallback: string;
  reason: HoldReason;
  since: u64;
  timeout_secs: u64;
}

/**
 * SEP-40 asset selector, mirrored so the desk does not depend on the oracle crate.
 */
export type Asset = {tag: "Stellar", values: readonly [string]} | {tag: "Other", values: readonly [string]};


export interface Offer {
  cash_token: string;
  collateral_token: string;
  expiry_ts: u64;
  haircut_bps: u32;
  id: u64;
  maker: string;
  min_fill: i128;
  posted_ts: u64;
  principal_max: i128;
  principal_remaining: i128;
  rate_bps: u32;
  status: OfferStatus;
  term_secs: u64;
}


export interface Quote {
  accrued_interest: i128;
  can_claim_default: boolean;
  can_close: boolean;
  can_margin_call: boolean;
  can_roll: boolean;
  can_top_up: boolean;
  collateral_amount: i128;
  collateral_value: i128;
  debt: i128;
  fee: i128;
  holds: Array<Hold>;
  margin_deadline_ts: u64;
  maturity_ts: u64;
  nav: i128;
  nav_age_secs: u64;
  nav_decimals: u32;
  nav_stale: boolean;
  nav_ts: u64;
  principal: i128;
  ratio_bps: u32;
  required_value: i128;
  seconds_to_maturity: u64;
  status: TradeStatus;
  top_up_needed: i128;
  trade_id: u64;
}


export interface Stats {
  collateral_open: i128;
  escrowed_total: i128;
  fee_bps: u32;
  offers_open: u64;
  offers_total: u64;
  paused: boolean;
  principal_open: i128;
  trades_open: u64;
  trades_total: u64;
}


export interface Trade {
  borrower: string;
  cash_decimals: u32;
  cash_token: string;
  closed_ts: u64;
  collateral_amount: i128;
  collateral_decimals: u32;
  collateral_token: string;
  fee_paid: i128;
  haircut_bps: u32;
  holds: Array<Hold>;
  id: u64;
  interest_paid: i128;
  last_accrual_ts: u64;
  lender: string;
  maintenance_bps: u32;
  margin_deadline_ts: u64;
  maturity_ts: u64;
  nav_decimals: u32;
  nav_open: i128;
  offer_id: u64;
  open_ts: u64;
  principal: i128;
  rate_bps: u32;
  status: TradeStatus;
}


export interface Config {
  admin: string;
  fee_bps: u32;
  fee_recipient: string;
  params: DeskParams;
}





export interface Reconcile {
  balance: i128;
  escrowed: i128;
}



export interface CashConfig {
  decimals: u32;
  enabled: boolean;
  token: string;
}


export interface DeskParams {
  grace_secs: u64;
  hold_timeout_secs: u64;
  margin_deadline_secs: u64;
  max_nav_age_secs: u64;
  min_accrual_secs: u64;
  min_principal: i128;
}

export enum HoldReason {
  DeliveryUnauthorized = 0,
}

export enum OfferStatus {
  Open = 0,
  Cancelled = 1,
  Filled = 2,
}

export enum TradeStatus {
  Open = 0,
  MarginCalled = 1,
  Closed = 2,
  Defaulted = 3,
}













export interface CollateralConfig {
  asset: Asset;
  decimals: u32;
  enabled: boolean;
  maintenance_bps: u32;
  max_haircut_bps: u32;
  max_nav_age_secs: u64;
  nav_decimals: u32;
  oracle: string;
  token: string;
}


/**
 * Desk error codes, frozen by docs/02 §9. Append only; the UI maps the
 * discriminant to human copy.
 */
export const Errors = {
  1: {message:"AlreadyInitialized"},
  2: {message:"NotInitialized"},
  3: {message:"Unauthorized"},
  4: {message:"NotFound"},
  5: {message:"InvalidAmount"},
  6: {message:"InvalidParam"},
  7: {message:"CollateralNotEligible"},
  8: {message:"CashNotEligible"},
  9: {message:"HaircutTooHigh"},
  10: {message:"OfferNotFound"},
  11: {message:"OfferClosed"},
  12: {message:"OfferExpired"},
  13: {message:"InsufficientEscrow"},
  14: {message:"MinFillNotMet"},
  15: {message:"StalePrice"},
  16: {message:"NoPrice"},
  17: {message:"PriceNotPositive"},
  18: {message:"CounterpartyNotAuthorized"},
  19: {message:"TradeNotOpen"},
  20: {message:"NotMature"},
  21: {message:"GraceNotElapsed"},
  22: {message:"MarginHealthy"},
  23: {message:"MarginCallActive"},
  24: {message:"MarginDeadlineNotPassed"},
  25: {message:"MarginUnhealthy"},
  26: {message:"HoldNotReady"},
  27: {message:"NoHold"},
  28: {message:"MathOverflow"},
  29: {message:"Paused"},
  30: {message:"SameToken"},
  31: {message:"FeeTooHigh"},
  32: {message:"TermOutOfBounds"},
  33: {message:"ExpiryInPast"},
  34: {message:"Overflow"}
}

export interface Client {
  /**
   * Construct and simulate a open transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  open: ({borrower, offer_id, principal}: {borrower: string, offer_id: u64, principal: i128}, options?: MethodOptions) => Promise<AssembledTransaction<Result<u64>>>

  /**
   * Construct and simulate a roll transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  roll: ({borrower, lender, trade_id, new_rate_bps, new_term_secs}: {borrower: string, lender: string, trade_id: u64, new_rate_bps: u32, new_term_secs: u64}, options?: MethodOptions) => Promise<AssembledTransaction<Result<void>>>

  /**
   * Construct and simulate a close transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  close: ({borrower, trade_id}: {borrower: string, trade_id: u64}, options?: MethodOptions) => Promise<AssembledTransaction<Result<void>>>

  /**
   * Construct and simulate a quote transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  quote: ({trade_id}: {trade_id: u64}, options?: MethodOptions) => Promise<AssembledTransaction<Option<Quote>>>

  /**
   * Construct and simulate a stats transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  stats: (options?: MethodOptions) => Promise<AssembledTransaction<Stats>>

  /**
   * Construct and simulate a top_up transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  top_up: ({borrower, trade_id, amount}: {borrower: string, trade_id: u64, amount: i128}, options?: MethodOptions) => Promise<AssembledTransaction<Result<void>>>

  /**
   * Construct and simulate a set_fee transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  set_fee: ({admin, fee_bps, fee_recipient}: {admin: string, fee_bps: u32, fee_recipient: string}, options?: MethodOptions) => Promise<AssembledTransaction<Result<void>>>

  /**
   * Construct and simulate a upgrade transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  upgrade: ({admin, new_wasm_hash}: {admin: string, new_wasm_hash: Buffer}, options?: MethodOptions) => Promise<AssembledTransaction<Result<void>>>

  /**
   * Construct and simulate a version transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  version: (options?: MethodOptions) => Promise<AssembledTransaction<u32>>

  /**
   * Construct and simulate a next_ids transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  next_ids: (options?: MethodOptions) => Promise<AssembledTransaction<Ids>>

  /**
   * Construct and simulate a get_offer transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  get_offer: ({offer_id}: {offer_id: u64}, options?: MethodOptions) => Promise<AssembledTransaction<Option<Offer>>>

  /**
   * Construct and simulate a get_trade transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  get_trade: ({trade_id}: {trade_id: u64}, options?: MethodOptions) => Promise<AssembledTransaction<Option<Trade>>>

  /**
   * Construct and simulate a is_paused transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  is_paused: (options?: MethodOptions) => Promise<AssembledTransaction<boolean>>

  /**
   * Construct and simulate a reconcile transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  reconcile: ({cash_token}: {cash_token: string}, options?: MethodOptions) => Promise<AssembledTransaction<Reconcile>>

  /**
   * Construct and simulate a get_config transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  get_config: (options?: MethodOptions) => Promise<AssembledTransaction<Config>>

  /**
   * Construct and simulate a post_offer transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  post_offer: ({maker, cash_token, collateral_token, principal_max, min_fill, rate_bps, haircut_bps, term_secs, expiry_ts}: {maker: string, cash_token: string, collateral_token: string, principal_max: i128, min_fill: i128, rate_bps: u32, haircut_bps: u32, term_secs: u64, expiry_ts: u64}, options?: MethodOptions) => Promise<AssembledTransaction<Result<u64>>>

  /**
   * Construct and simulate a set_params transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  set_params: ({admin, params}: {admin: string, params: DeskParams}, options?: MethodOptions) => Promise<AssembledTransaction<Result<void>>>

  /**
   * Construct and simulate a set_paused transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  set_paused: ({admin, paused}: {admin: string, paused: boolean}, options?: MethodOptions) => Promise<AssembledTransaction<Result<void>>>

  /**
   * Construct and simulate a margin_call transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  margin_call: ({lender, trade_id}: {lender: string, trade_id: u64}, options?: MethodOptions) => Promise<AssembledTransaction<Result<void>>>

  /**
   * Construct and simulate a cancel_offer transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  cancel_offer: ({maker, offer_id}: {maker: string, offer_id: u64}, options?: MethodOptions) => Promise<AssembledTransaction<Result<void>>>

  /**
   * Construct and simulate a release_hold transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  release_hold: ({trade_id, index}: {trade_id: u64, index: u32}, options?: MethodOptions) => Promise<AssembledTransaction<Result<void>>>

  /**
   * Construct and simulate a claim_default transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  claim_default: ({lender, trade_id}: {lender: string, trade_id: u64}, options?: MethodOptions) => Promise<AssembledTransaction<Result<void>>>

  /**
   * Construct and simulate a list_offer_ids transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  list_offer_ids: ({from_id, limit}: {from_id: u64, limit: u32}, options?: MethodOptions) => Promise<AssembledTransaction<Array<u64>>>

  /**
   * Construct and simulate a list_trade_ids transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  list_trade_ids: ({from_id, limit}: {from_id: u64, limit: u32}, options?: MethodOptions) => Promise<AssembledTransaction<Array<u64>>>

  /**
   * Construct and simulate a set_cash_token transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  set_cash_token: ({admin, token, enabled}: {admin: string, token: string, enabled: boolean}, options?: MethodOptions) => Promise<AssembledTransaction<Result<void>>>

  /**
   * Construct and simulate a set_collateral transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  set_collateral: ({admin, token, oracle, asset, maintenance_bps, max_haircut_bps, max_nav_age_secs, enabled}: {admin: string, token: string, oracle: string, asset: Asset, maintenance_bps: u32, max_haircut_bps: u32, max_nav_age_secs: u64, enabled: boolean}, options?: MethodOptions) => Promise<AssembledTransaction<Result<void>>>

  /**
   * Construct and simulate a get_cash_config transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  get_cash_config: ({token}: {token: string}, options?: MethodOptions) => Promise<AssembledTransaction<Option<CashConfig>>>

  /**
   * Construct and simulate a get_collateral_config transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  get_collateral_config: ({token}: {token: string}, options?: MethodOptions) => Promise<AssembledTransaction<Option<CollateralConfig>>>

}
export class Client extends ContractClient {
  static async deploy<T = Client>(
        /** Constructor/Initialization Args for the contract's `__constructor` method */
        {admin, fee_bps, fee_recipient, params}: {admin: string, fee_bps: u32, fee_recipient: string, params: DeskParams},
    /** Options for initializing a Client as well as for calling a method, with extras specific to deploying. */
    options: MethodOptions &
      Omit<ContractClientOptions, "contractId"> & {
        /** The hash of the Wasm blob, which must already be installed on-chain. */
        wasmHash: Buffer | string;
        /** Salt used to generate the contract's ID. Passed through to {@link Operation.createCustomContract}. Default: random. */
        salt?: Buffer | Uint8Array;
        /** The format used to decode `wasmHash`, if it's provided as a string. */
        format?: "hex" | "base64";
      }
  ): Promise<AssembledTransaction<T>> {
    return ContractClient.deploy({admin, fee_bps, fee_recipient, params}, options)
  }
  constructor(public readonly options: ContractClientOptions) {
    super(
      new ContractSpec([ "AAAAAAAAAAAAAAAEb3BlbgAAAAMAAAAAAAAACGJvcnJvd2VyAAAAEwAAAAAAAAAIb2ZmZXJfaWQAAAAGAAAAAAAAAAlwcmluY2lwYWwAAAAAAAALAAAAAQAAA+kAAAAGAAAH0AAAAAVFcnJvcgAAAA==",
        "AAAAAAAAAAAAAAAEcm9sbAAAAAUAAAAAAAAACGJvcnJvd2VyAAAAEwAAAAAAAAAGbGVuZGVyAAAAAAATAAAAAAAAAAh0cmFkZV9pZAAAAAYAAAAAAAAADG5ld19yYXRlX2JwcwAAAAQAAAAAAAAADW5ld190ZXJtX3NlY3MAAAAAAAAGAAAAAQAAA+kAAAACAAAH0AAAAAVFcnJvcgAAAA==",
        "AAAAAAAAAAAAAAAFY2xvc2UAAAAAAAACAAAAAAAAAAhib3Jyb3dlcgAAABMAAAAAAAAACHRyYWRlX2lkAAAABgAAAAEAAAPpAAAAAgAAB9AAAAAFRXJyb3IAAAA=",
        "AAAAAAAAAAAAAAAFcXVvdGUAAAAAAAABAAAAAAAAAAh0cmFkZV9pZAAAAAYAAAABAAAD6AAAB9AAAAAFUXVvdGUAAAA=",
        "AAAAAAAAAAAAAAAFc3RhdHMAAAAAAAAAAAAAAQAAB9AAAAAFU3RhdHMAAAA=",
        "AAAAAAAAAAAAAAAGdG9wX3VwAAAAAAADAAAAAAAAAAhib3Jyb3dlcgAAABMAAAAAAAAACHRyYWRlX2lkAAAABgAAAAAAAAAGYW1vdW50AAAAAAALAAAAAQAAA+kAAAACAAAH0AAAAAVFcnJvcgAAAA==",
        "AAAAAAAAAAAAAAAHc2V0X2ZlZQAAAAADAAAAAAAAAAVhZG1pbgAAAAAAABMAAAAAAAAAB2ZlZV9icHMAAAAABAAAAAAAAAANZmVlX3JlY2lwaWVudAAAAAAAABMAAAABAAAD6QAAAAIAAAfQAAAABUVycm9yAAAA",
        "AAAAAAAAAAAAAAAHdXBncmFkZQAAAAACAAAAAAAAAAVhZG1pbgAAAAAAABMAAAAAAAAADW5ld193YXNtX2hhc2gAAAAAAAPuAAAAIAAAAAEAAAPpAAAAAgAAB9AAAAAFRXJyb3IAAAA=",
        "AAAAAAAAAAAAAAAHdmVyc2lvbgAAAAAAAAAAAQAAAAQ=",
        "AAAAAAAAAAAAAAAIbmV4dF9pZHMAAAAAAAAAAQAAB9AAAAADSWRzAA==",
        "AAAAAAAAAAAAAAAJZ2V0X29mZmVyAAAAAAAAAQAAAAAAAAAIb2ZmZXJfaWQAAAAGAAAAAQAAA+gAAAfQAAAABU9mZmVyAAAA",
        "AAAAAAAAAAAAAAAJZ2V0X3RyYWRlAAAAAAAAAQAAAAAAAAAIdHJhZGVfaWQAAAAGAAAAAQAAA+gAAAfQAAAABVRyYWRlAAAA",
        "AAAAAAAAAAAAAAAJaXNfcGF1c2VkAAAAAAAAAAAAAAEAAAAB",
        "AAAAAAAAAAAAAAAJcmVjb25jaWxlAAAAAAAAAQAAAAAAAAAKY2FzaF90b2tlbgAAAAAAEwAAAAEAAAfQAAAACVJlY29uY2lsZQAAAA==",
        "AAAAAAAAAAAAAAAKZ2V0X2NvbmZpZwAAAAAAAAAAAAEAAAfQAAAABkNvbmZpZwAA",
        "AAAAAAAAAAAAAAAKcG9zdF9vZmZlcgAAAAAACQAAAAAAAAAFbWFrZXIAAAAAAAATAAAAAAAAAApjYXNoX3Rva2VuAAAAAAATAAAAAAAAABBjb2xsYXRlcmFsX3Rva2VuAAAAEwAAAAAAAAANcHJpbmNpcGFsX21heAAAAAAAAAsAAAAAAAAACG1pbl9maWxsAAAACwAAAAAAAAAIcmF0ZV9icHMAAAAEAAAAAAAAAAtoYWlyY3V0X2JwcwAAAAAEAAAAAAAAAAl0ZXJtX3NlY3MAAAAAAAAGAAAAAAAAAAlleHBpcnlfdHMAAAAAAAAGAAAAAQAAA+kAAAAGAAAH0AAAAAVFcnJvcgAAAA==",
        "AAAAAAAAAAAAAAAKc2V0X3BhcmFtcwAAAAAAAgAAAAAAAAAFYWRtaW4AAAAAAAATAAAAAAAAAAZwYXJhbXMAAAAAB9AAAAAKRGVza1BhcmFtcwAAAAAAAQAAA+kAAAACAAAH0AAAAAVFcnJvcgAAAA==",
        "AAAAAAAAAAAAAAAKc2V0X3BhdXNlZAAAAAAAAgAAAAAAAAAFYWRtaW4AAAAAAAATAAAAAAAAAAZwYXVzZWQAAAAAAAEAAAABAAAD6QAAAAIAAAfQAAAABUVycm9yAAAA",
        "AAAAAAAAAAAAAAALbWFyZ2luX2NhbGwAAAAAAgAAAAAAAAAGbGVuZGVyAAAAAAATAAAAAAAAAAh0cmFkZV9pZAAAAAYAAAABAAAD6QAAAAIAAAfQAAAABUVycm9yAAAA",
        "AAAAAAAAAAAAAAAMY2FuY2VsX29mZmVyAAAAAgAAAAAAAAAFbWFrZXIAAAAAAAATAAAAAAAAAAhvZmZlcl9pZAAAAAYAAAABAAAD6QAAAAIAAAfQAAAABUVycm9yAAAA",
        "AAAAAAAAAAAAAAAMcmVsZWFzZV9ob2xkAAAAAgAAAAAAAAAIdHJhZGVfaWQAAAAGAAAAAAAAAAVpbmRleAAAAAAAAAQAAAABAAAD6QAAAAIAAAfQAAAABUVycm9yAAAA",
        "AAAAAAAAAAAAAAANX19jb25zdHJ1Y3RvcgAAAAAAAAQAAAAAAAAABWFkbWluAAAAAAAAEwAAAAAAAAAHZmVlX2JwcwAAAAAEAAAAAAAAAA1mZWVfcmVjaXBpZW50AAAAAAAAEwAAAAAAAAAGcGFyYW1zAAAAAAfQAAAACkRlc2tQYXJhbXMAAAAAAAA=",
        "AAAAAAAAAAAAAAANY2xhaW1fZGVmYXVsdAAAAAAAAAIAAAAAAAAABmxlbmRlcgAAAAAAEwAAAAAAAAAIdHJhZGVfaWQAAAAGAAAAAQAAA+kAAAACAAAH0AAAAAVFcnJvcgAAAA==",
        "AAAAAAAAAAAAAAAObGlzdF9vZmZlcl9pZHMAAAAAAAIAAAAAAAAAB2Zyb21faWQAAAAABgAAAAAAAAAFbGltaXQAAAAAAAAEAAAAAQAAA+oAAAAG",
        "AAAAAAAAAAAAAAAObGlzdF90cmFkZV9pZHMAAAAAAAIAAAAAAAAAB2Zyb21faWQAAAAABgAAAAAAAAAFbGltaXQAAAAAAAAEAAAAAQAAA+oAAAAG",
        "AAAAAAAAAAAAAAAOc2V0X2Nhc2hfdG9rZW4AAAAAAAMAAAAAAAAABWFkbWluAAAAAAAAEwAAAAAAAAAFdG9rZW4AAAAAAAATAAAAAAAAAAdlbmFibGVkAAAAAAEAAAABAAAD6QAAAAIAAAfQAAAABUVycm9yAAAA",
        "AAAAAAAAAAAAAAAOc2V0X2NvbGxhdGVyYWwAAAAAAAgAAAAAAAAABWFkbWluAAAAAAAAEwAAAAAAAAAFdG9rZW4AAAAAAAATAAAAAAAAAAZvcmFjbGUAAAAAABMAAAAAAAAABWFzc2V0AAAAAAAH0AAAAAVBc3NldAAAAAAAAAAAAAAPbWFpbnRlbmFuY2VfYnBzAAAAAAQAAAAAAAAAD21heF9oYWlyY3V0X2JwcwAAAAAEAAAAAAAAABBtYXhfbmF2X2FnZV9zZWNzAAAABgAAAAAAAAAHZW5hYmxlZAAAAAABAAAAAQAAA+kAAAACAAAH0AAAAAVFcnJvcgAAAA==",
        "AAAAAAAAAAAAAAAPZ2V0X2Nhc2hfY29uZmlnAAAAAAEAAAAAAAAABXRva2VuAAAAAAAAEwAAAAEAAAPoAAAH0AAAAApDYXNoQ29uZmlnAAA=",
        "AAAAAAAAAAAAAAAVZ2V0X2NvbGxhdGVyYWxfY29uZmlnAAAAAAAAAQAAAAAAAAAFdG9rZW4AAAAAAAATAAAAAQAAA+gAAAfQAAAAEENvbGxhdGVyYWxDb25maWc=",
        "AAAAAQAAAAAAAAAAAAAAA0lkcwAAAAACAAAAAAAAAA1uZXh0X29mZmVyX2lkAAAAAAAABgAAAAAAAAANbmV4dF90cmFkZV9pZAAAAAAAAAY=",
        "AAAAAQAAAAAAAAAAAAAABEhvbGQAAAAGAAAAAAAAAAZhbW91bnQAAAAAAAsAAAAAAAAAC2JlbmVmaWNpYXJ5AAAAABMAAAAAAAAACGZhbGxiYWNrAAAAEwAAAAAAAAAGcmVhc29uAAAAAAfQAAAACkhvbGRSZWFzb24AAAAAAAAAAAAFc2luY2UAAAAAAAAGAAAAAAAAAAx0aW1lb3V0X3NlY3MAAAAG",
        "AAAAAgAAAFBTRVAtNDAgYXNzZXQgc2VsZWN0b3IsIG1pcnJvcmVkIHNvIHRoZSBkZXNrIGRvZXMgbm90IGRlcGVuZCBvbiB0aGUgb3JhY2xlIGNyYXRlLgAAAAAAAAAFQXNzZXQAAAAAAAACAAAAAQAAAAAAAAAHU3RlbGxhcgAAAAABAAAAEwAAAAEAAAAAAAAABU90aGVyAAAAAAAAAQAAABE=",
        "AAAAAQAAAAAAAAAAAAAABU9mZmVyAAAAAAAADQAAAAAAAAAKY2FzaF90b2tlbgAAAAAAEwAAAAAAAAAQY29sbGF0ZXJhbF90b2tlbgAAABMAAAAAAAAACWV4cGlyeV90cwAAAAAAAAYAAAAAAAAAC2hhaXJjdXRfYnBzAAAAAAQAAAAAAAAAAmlkAAAAAAAGAAAAAAAAAAVtYWtlcgAAAAAAABMAAAAAAAAACG1pbl9maWxsAAAACwAAAAAAAAAJcG9zdGVkX3RzAAAAAAAABgAAAAAAAAANcHJpbmNpcGFsX21heAAAAAAAAAsAAAAAAAAAE3ByaW5jaXBhbF9yZW1haW5pbmcAAAAACwAAAAAAAAAIcmF0ZV9icHMAAAAEAAAAAAAAAAZzdGF0dXMAAAAAB9AAAAALT2ZmZXJTdGF0dXMAAAAAAAAAAAl0ZXJtX3NlY3MAAAAAAAAG",
        "AAAAAQAAAAAAAAAAAAAABVF1b3RlAAAAAAAAGQAAAAAAAAAQYWNjcnVlZF9pbnRlcmVzdAAAAAsAAAAAAAAAEWNhbl9jbGFpbV9kZWZhdWx0AAAAAAAAAQAAAAAAAAAJY2FuX2Nsb3NlAAAAAAAAAQAAAAAAAAAPY2FuX21hcmdpbl9jYWxsAAAAAAEAAAAAAAAACGNhbl9yb2xsAAAAAQAAAAAAAAAKY2FuX3RvcF91cAAAAAAAAQAAAAAAAAARY29sbGF0ZXJhbF9hbW91bnQAAAAAAAALAAAAAAAAABBjb2xsYXRlcmFsX3ZhbHVlAAAACwAAAAAAAAAEZGVidAAAAAsAAAAAAAAAA2ZlZQAAAAALAAAAAAAAAAVob2xkcwAAAAAAA+oAAAfQAAAABEhvbGQAAAAAAAAAEm1hcmdpbl9kZWFkbGluZV90cwAAAAAABgAAAAAAAAALbWF0dXJpdHlfdHMAAAAABgAAAAAAAAADbmF2AAAAAAsAAAAAAAAADG5hdl9hZ2Vfc2VjcwAAAAYAAAAAAAAADG5hdl9kZWNpbWFscwAAAAQAAAAAAAAACW5hdl9zdGFsZQAAAAAAAAEAAAAAAAAABm5hdl90cwAAAAAABgAAAAAAAAAJcHJpbmNpcGFsAAAAAAAACwAAAAAAAAAJcmF0aW9fYnBzAAAAAAAABAAAAAAAAAAOcmVxdWlyZWRfdmFsdWUAAAAAAAsAAAAAAAAAE3NlY29uZHNfdG9fbWF0dXJpdHkAAAAABgAAAAAAAAAGc3RhdHVzAAAAAAfQAAAAC1RyYWRlU3RhdHVzAAAAAAAAAAANdG9wX3VwX25lZWRlZAAAAAAAAAsAAAAAAAAACHRyYWRlX2lkAAAABg==",
        "AAAAAQAAAAAAAAAAAAAABVN0YXRzAAAAAAAACQAAAAAAAAAPY29sbGF0ZXJhbF9vcGVuAAAAAAsAAAAAAAAADmVzY3Jvd2VkX3RvdGFsAAAAAAALAAAAAAAAAAdmZWVfYnBzAAAAAAQAAAAAAAAAC29mZmVyc19vcGVuAAAAAAYAAAAAAAAADG9mZmVyc190b3RhbAAAAAYAAAAAAAAABnBhdXNlZAAAAAAAAQAAAAAAAAAOcHJpbmNpcGFsX29wZW4AAAAAAAsAAAAAAAAAC3RyYWRlc19vcGVuAAAAAAYAAAAAAAAADHRyYWRlc190b3RhbAAAAAY=",
        "AAAAAQAAAAAAAAAAAAAABVRyYWRlAAAAAAAAGAAAAAAAAAAIYm9ycm93ZXIAAAATAAAAAAAAAA1jYXNoX2RlY2ltYWxzAAAAAAAABAAAAAAAAAAKY2FzaF90b2tlbgAAAAAAEwAAAAAAAAAJY2xvc2VkX3RzAAAAAAAABgAAAAAAAAARY29sbGF0ZXJhbF9hbW91bnQAAAAAAAALAAAAAAAAABNjb2xsYXRlcmFsX2RlY2ltYWxzAAAAAAQAAAAAAAAAEGNvbGxhdGVyYWxfdG9rZW4AAAATAAAAAAAAAAhmZWVfcGFpZAAAAAsAAAAAAAAAC2hhaXJjdXRfYnBzAAAAAAQAAAAAAAAABWhvbGRzAAAAAAAD6gAAB9AAAAAESG9sZAAAAAAAAAACaWQAAAAAAAYAAAAAAAAADWludGVyZXN0X3BhaWQAAAAAAAALAAAAAAAAAA9sYXN0X2FjY3J1YWxfdHMAAAAABgAAAAAAAAAGbGVuZGVyAAAAAAATAAAAAAAAAA9tYWludGVuYW5jZV9icHMAAAAABAAAAAAAAAASbWFyZ2luX2RlYWRsaW5lX3RzAAAAAAAGAAAAAAAAAAttYXR1cml0eV90cwAAAAAGAAAAAAAAAAxuYXZfZGVjaW1hbHMAAAAEAAAAAAAAAAhuYXZfb3BlbgAAAAsAAAAAAAAACG9mZmVyX2lkAAAABgAAAAAAAAAHb3Blbl90cwAAAAAGAAAAAAAAAAlwcmluY2lwYWwAAAAAAAALAAAAAAAAAAhyYXRlX2JwcwAAAAQAAAAAAAAABnN0YXR1cwAAAAAH0AAAAAtUcmFkZVN0YXR1cwA=",
        "AAAAAQAAAAAAAAAAAAAABkNvbmZpZwAAAAAABAAAAAAAAAAFYWRtaW4AAAAAAAATAAAAAAAAAAdmZWVfYnBzAAAAAAQAAAAAAAAADWZlZV9yZWNpcGllbnQAAAAAAAATAAAAAAAAAAZwYXJhbXMAAAAAB9AAAAAKRGVza1BhcmFtcwAA",
        "AAAABQAAAAAAAAAAAAAABkZlZVNldAAAAAAAAgAAAAZhcHN0YXIAAAAAAAdmZWVfc2V0AAAAAAIAAAAAAAAAB2ZlZV9icHMAAAAABAAAAAAAAAAAAAAADWZlZV9yZWNpcGllbnQAAAAAAAATAAAAAAAAAAI=",
        "AAAABQAAAAAAAAAAAAAAB0Nhc2hTZXQAAAAAAgAAAAZhcHN0YXIAAAAAAAhjYXNoX3NldAAAAAMAAAAAAAAABXRva2VuAAAAAAAAEwAAAAAAAAAAAAAACGRlY2ltYWxzAAAABAAAAAAAAAAAAAAAB2VuYWJsZWQAAAAAAQAAAAAAAAAC",
        "AAAABQAAAAAAAAAAAAAACFVwZ3JhZGVkAAAAAgAAAAZhcHN0YXIAAAAAAAh1cGdyYWRlZAAAAAIAAAAAAAAADW5ld193YXNtX2hhc2gAAAAAAAPuAAAAIAAAAAAAAAAAAAAABmxlZGdlcgAAAAAABAAAAAAAAAAC",
        "AAAAAQAAAAAAAAAAAAAACVJlY29uY2lsZQAAAAAAAAIAAAAAAAAAB2JhbGFuY2UAAAAACwAAAAAAAAAIZXNjcm93ZWQAAAAL",
        "AAAABQAAAAAAAAAAAAAACVBhcmFtc1NldAAAAAAAAAIAAAAGYXBzdGFyAAAAAAAKcGFyYW1zX3NldAAAAAAABQAAAAAAAAAQbWF4X25hdl9hZ2Vfc2VjcwAAAAYAAAAAAAAAAAAAAApncmFjZV9zZWNzAAAAAAAGAAAAAAAAAAAAAAAUbWFyZ2luX2RlYWRsaW5lX3NlY3MAAAAGAAAAAAAAAAAAAAARaG9sZF90aW1lb3V0X3NlY3MAAAAAAAAGAAAAAAAAAAAAAAAQbWluX2FjY3J1YWxfc2VjcwAAAAYAAAAAAAAAAg==",
        "AAAAAQAAAAAAAAAAAAAACkNhc2hDb25maWcAAAAAAAMAAAAAAAAACGRlY2ltYWxzAAAABAAAAAAAAAAHZW5hYmxlZAAAAAABAAAAAAAAAAV0b2tlbgAAAAAAABM=",
        "AAAAAQAAAAAAAAAAAAAACkRlc2tQYXJhbXMAAAAAAAYAAAAAAAAACmdyYWNlX3NlY3MAAAAAAAYAAAAAAAAAEWhvbGRfdGltZW91dF9zZWNzAAAAAAAABgAAAAAAAAAUbWFyZ2luX2RlYWRsaW5lX3NlY3MAAAAGAAAAAAAAABBtYXhfbmF2X2FnZV9zZWNzAAAABgAAAAAAAAAQbWluX2FjY3J1YWxfc2VjcwAAAAYAAAAAAAAADW1pbl9wcmluY2lwYWwAAAAAAAAL",
        "AAAAAwAAAAAAAAAAAAAACkhvbGRSZWFzb24AAAAAAAEAAAAAAAAAFERlbGl2ZXJ5VW5hdXRob3JpemVkAAAAAA==",
        "AAAAAwAAAAAAAAAAAAAAC09mZmVyU3RhdHVzAAAAAAMAAAAAAAAABE9wZW4AAAAAAAAAAAAAAAlDYW5jZWxsZWQAAAAAAAABAAAAAAAAAAZGaWxsZWQAAAAAAAI=",
        "AAAAAwAAAAAAAAAAAAAAC1RyYWRlU3RhdHVzAAAAAAQAAAAAAAAABE9wZW4AAAAAAAAAAAAAAAxNYXJnaW5DYWxsZWQAAAABAAAAAAAAAAZDbG9zZWQAAAAAAAIAAAAAAAAACURlZmF1bHRlZAAAAAAAAAM=",
        "AAAABQAAAAAAAAAAAAAAC0luaXRpYWxpemVkAAAAAAIAAAAGYXBzdGFyAAAAAAALaW5pdGlhbGl6ZWQAAAAABAAAAAAAAAAFYWRtaW4AAAAAAAATAAAAAAAAAAAAAAAHZmVlX2JwcwAAAAAEAAAAAAAAAAAAAAANZmVlX3JlY2lwaWVudAAAAAAAABMAAAAAAAAAAAAAABBtYXhfbmF2X2FnZV9zZWNzAAAABgAAAAAAAAAC",
        "AAAABQAAAAAAAAAAAAAAC09mZmVyUG9zdGVkAAAAAAIAAAAGYXBzdGFyAAAAAAAMb2ZmZXJfcG9zdGVkAAAACgAAAAAAAAAIb2ZmZXJfaWQAAAAGAAAAAAAAAAAAAAAFbWFrZXIAAAAAAAATAAAAAAAAAAAAAAAKY2FzaF90b2tlbgAAAAAAEwAAAAAAAAAAAAAAEGNvbGxhdGVyYWxfdG9rZW4AAAATAAAAAAAAAAAAAAANcHJpbmNpcGFsX21heAAAAAAAAAsAAAAAAAAAAAAAAAhtaW5fZmlsbAAAAAsAAAAAAAAAAAAAAAhyYXRlX2JwcwAAAAQAAAAAAAAAAAAAAAtoYWlyY3V0X2JwcwAAAAAEAAAAAAAAAAAAAAAJdGVybV9zZWNzAAAAAAAABgAAAAAAAAAAAAAACWV4cGlyeV90cwAAAAAAAAYAAAAAAAAAAg==",
        "AAAABQAAAAAAAAAAAAAAC1RyYWRlQ2xvc2VkAAAAAAIAAAAGYXBzdGFyAAAAAAAMdHJhZGVfY2xvc2VkAAAABgAAAAAAAAAIdHJhZGVfaWQAAAAGAAAAAAAAAAAAAAAJcHJpbmNpcGFsAAAAAAAACwAAAAAAAAAAAAAACGludGVyZXN0AAAACwAAAAAAAAAAAAAAA2ZlZQAAAAALAAAAAAAAAAAAAAADbmF2AAAAAAsAAAAAAAAAAAAAAAVob2xkcwAAAAAAAAQAAAAAAAAAAg==",
        "AAAABQAAAAAAAAAAAAAAC1RyYWRlT3BlbmVkAAAAAAIAAAAGYXBzdGFyAAAAAAAMdHJhZGVfb3BlbmVkAAAACgAAAAAAAAAIdHJhZGVfaWQAAAAGAAAAAAAAAAAAAAAIb2ZmZXJfaWQAAAAGAAAAAAAAAAAAAAAGbGVuZGVyAAAAAAATAAAAAAAAAAAAAAAIYm9ycm93ZXIAAAATAAAAAAAAAAAAAAAJcHJpbmNpcGFsAAAAAAAACwAAAAAAAAAAAAAAEWNvbGxhdGVyYWxfYW1vdW50AAAAAAAACwAAAAAAAAAAAAAAA25hdgAAAAALAAAAAAAAAAAAAAAIcmF0ZV9icHMAAAAEAAAAAAAAAAAAAAALaGFpcmN1dF9icHMAAAAABAAAAAAAAAAAAAAAC21hdHVyaXR5X3RzAAAAAAYAAAAAAAAAAg==",
        "AAAABQAAAAAAAAAAAAAAC1RyYWRlUm9sbGVkAAAAAAIAAAAGYXBzdGFyAAAAAAAMdHJhZGVfcm9sbGVkAAAABgAAAAAAAAAIdHJhZGVfaWQAAAAGAAAAAAAAAAAAAAAMb2xkX3JhdGVfYnBzAAAABAAAAAAAAAAAAAAADG5ld19yYXRlX2JwcwAAAAQAAAAAAAAAAAAAAA1pbnRlcmVzdF9wYWlkAAAAAAAACwAAAAAAAAAAAAAACGZlZV9wYWlkAAAACwAAAAAAAAAAAAAAC21hdHVyaXR5X3RzAAAAAAYAAAAAAAAAAg==",
        "AAAABQAAAAAAAAAAAAAADEhvbGRSZWxlYXNlZAAAAAIAAAAGYXBzdGFyAAAAAAANaG9sZF9yZWxlYXNlZAAAAAAAAAUAAAAAAAAACHRyYWRlX2lkAAAABgAAAAAAAAAAAAAABWluZGV4AAAAAAAABAAAAAAAAAAAAAAAC2JlbmVmaWNpYXJ5AAAAABMAAAAAAAAAAAAAAAZhbW91bnQAAAAAAAsAAAAAAAAAAAAAAA1mYWxsYmFja191c2VkAAAAAAAAAQAAAAAAAAAC",
        "AAAABQAAAAAAAAAAAAAADE1hcmdpbkNhbGxlZAAAAAIAAAAGYXBzdGFyAAAAAAANbWFyZ2luX2NhbGxlZAAAAAAAAAQAAAAAAAAACHRyYWRlX2lkAAAABgAAAAAAAAAAAAAAA25hdgAAAAALAAAAAAAAAAAAAAAJcmF0aW9fYnBzAAAAAAAABAAAAAAAAAAAAAAAC2RlYWRsaW5lX3RzAAAAAAYAAAAAAAAAAg==",
        "AAAABQAAAAAAAAAAAAAADUNvbGxhdGVyYWxTZXQAAAAAAAACAAAABmFwc3RhcgAAAAAADmNvbGxhdGVyYWxfc2V0AAAAAAAGAAAAAAAAAAV0b2tlbgAAAAAAABMAAAAAAAAAAAAAAAZvcmFjbGUAAAAAABMAAAAAAAAAAAAAAAVhc3NldAAAAAAAB9AAAAAFQXNzZXQAAAAAAAAAAAAAAAAAAA9tYWludGVuYW5jZV9icHMAAAAABAAAAAAAAAAAAAAAD21heF9oYWlyY3V0X2JwcwAAAAAEAAAAAAAAAAAAAAAHZW5hYmxlZAAAAAABAAAAAAAAAAI=",
        "AAAABQAAAAAAAAAAAAAADVBhdXNlZENoYW5nZWQAAAAAAAACAAAABmFwc3RhcgAAAAAABnBhdXNlZAAAAAAAAQAAAAAAAAAGcGF1c2VkAAAAAAABAAAAAAAAAAI=",
        "AAAABQAAAAAAAAAAAAAADk9mZmVyQ2FuY2VsbGVkAAAAAAACAAAABmFwc3RhcgAAAAAAD29mZmVyX2NhbmNlbGxlZAAAAAADAAAAAAAAAAhvZmZlcl9pZAAAAAYAAAAAAAAAAAAAAAVtYWtlcgAAAAAAABMAAAAAAAAAAAAAAAZyZWZ1bmQAAAAAAAsAAAAAAAAAAg==",
        "AAAABQAAAAAAAAAAAAAADlRyYWRlRGVmYXVsdGVkAAAAAAACAAAABmFwc3RhcgAAAAAAD3RyYWRlX2RlZmF1bHRlZAAAAAAHAAAAAAAAAAh0cmFkZV9pZAAAAAYAAAAAAAAAAAAAAANuYXYAAAAACwAAAAAAAAAAAAAABGRlYnQAAAALAAAAAAAAAAAAAAARbGVuZGVyX2NvbGxhdGVyYWwAAAAAAAALAAAAAAAAAAAAAAAPYm9ycm93ZXJfZXhjZXNzAAAAAAsAAAAAAAAAAAAAAAlzaG9ydGZhbGwAAAAAAAALAAAAAAAAAAAAAAAFaG9sZHMAAAAAAAAEAAAAAAAAAAI=",
        "AAAAAQAAAAAAAAAAAAAAEENvbGxhdGVyYWxDb25maWcAAAAJAAAAAAAAAAVhc3NldAAAAAAAB9AAAAAFQXNzZXQAAAAAAAAAAAAACGRlY2ltYWxzAAAABAAAAAAAAAAHZW5hYmxlZAAAAAABAAAAAAAAAA9tYWludGVuYW5jZV9icHMAAAAABAAAAAAAAAAPbWF4X2hhaXJjdXRfYnBzAAAAAAQAAAAAAAAAEG1heF9uYXZfYWdlX3NlY3MAAAAGAAAAAAAAAAxuYXZfZGVjaW1hbHMAAAAEAAAAAAAAAAZvcmFjbGUAAAAAABMAAAAAAAAABXRva2VuAAAAAAAAEw==",
        "AAAABQAAAAAAAAAAAAAAEENvbGxhdGVyYWxUb3BwZWQAAAACAAAABmFwc3RhcgAAAAAAEWNvbGxhdGVyYWxfdG9wcGVkAAAAAAAABAAAAAAAAAAIdHJhZGVfaWQAAAAGAAAAAAAAAAAAAAAGYW1vdW50AAAAAAALAAAAAAAAAAAAAAARY29sbGF0ZXJhbF9hbW91bnQAAAAAAAALAAAAAAAAAAAAAAAJcmF0aW9fYnBzAAAAAAAABAAAAAAAAAAC",
        "AAAABAAAAGFEZXNrIGVycm9yIGNvZGVzLCBmcm96ZW4gYnkgZG9jcy8wMiDCpzkuIEFwcGVuZCBvbmx5OyB0aGUgVUkgbWFwcyB0aGUKZGlzY3JpbWluYW50IHRvIGh1bWFuIGNvcHkuAAAAAAAAAAAAAAVFcnJvcgAAAAAAACIAAAAAAAAAEkFscmVhZHlJbml0aWFsaXplZAAAAAAAAQAAAAAAAAAOTm90SW5pdGlhbGl6ZWQAAAAAAAIAAAAAAAAADFVuYXV0aG9yaXplZAAAAAMAAAAAAAAACE5vdEZvdW5kAAAABAAAAAAAAAANSW52YWxpZEFtb3VudAAAAAAAAAUAAAAAAAAADEludmFsaWRQYXJhbQAAAAYAAAAAAAAAFUNvbGxhdGVyYWxOb3RFbGlnaWJsZQAAAAAAAAcAAAAAAAAAD0Nhc2hOb3RFbGlnaWJsZQAAAAAIAAAAAAAAAA5IYWlyY3V0VG9vSGlnaAAAAAAACQAAAAAAAAANT2ZmZXJOb3RGb3VuZAAAAAAAAAoAAAAAAAAAC09mZmVyQ2xvc2VkAAAAAAsAAAAAAAAADE9mZmVyRXhwaXJlZAAAAAwAAAAAAAAAEkluc3VmZmljaWVudEVzY3JvdwAAAAAADQAAAAAAAAANTWluRmlsbE5vdE1ldAAAAAAAAA4AAAAAAAAAClN0YWxlUHJpY2UAAAAAAA8AAAAAAAAAB05vUHJpY2UAAAAAEAAAAAAAAAAQUHJpY2VOb3RQb3NpdGl2ZQAAABEAAAAAAAAAGUNvdW50ZXJwYXJ0eU5vdEF1dGhvcml6ZWQAAAAAAAASAAAAAAAAAAxUcmFkZU5vdE9wZW4AAAATAAAAAAAAAAlOb3RNYXR1cmUAAAAAAAAUAAAAAAAAAA9HcmFjZU5vdEVsYXBzZWQAAAAAFQAAAAAAAAANTWFyZ2luSGVhbHRoeQAAAAAAABYAAAAAAAAAEE1hcmdpbkNhbGxBY3RpdmUAAAAXAAAAAAAAABdNYXJnaW5EZWFkbGluZU5vdFBhc3NlZAAAAAAYAAAAAAAAAA9NYXJnaW5VbmhlYWx0aHkAAAAAGQAAAAAAAAAMSG9sZE5vdFJlYWR5AAAAGgAAAAAAAAAGTm9Ib2xkAAAAAAAbAAAAAAAAAAxNYXRoT3ZlcmZsb3cAAAAcAAAAAAAAAAZQYXVzZWQAAAAAAB0AAAAAAAAACVNhbWVUb2tlbgAAAAAAAB4AAAAAAAAACkZlZVRvb0hpZ2gAAAAAAB8AAAAAAAAAD1Rlcm1PdXRPZkJvdW5kcwAAAAAgAAAAAAAAAAxFeHBpcnlJblBhc3QAAAAhAAAAAAAAAAhPdmVyZmxvdwAAACI=" ]),
      options
    )
  }
  public readonly fromJSON = {
    open: this.txFromJSON<Result<u64>>,
        roll: this.txFromJSON<Result<void>>,
        close: this.txFromJSON<Result<void>>,
        quote: this.txFromJSON<Option<Quote>>,
        stats: this.txFromJSON<Stats>,
        top_up: this.txFromJSON<Result<void>>,
        set_fee: this.txFromJSON<Result<void>>,
        upgrade: this.txFromJSON<Result<void>>,
        version: this.txFromJSON<u32>,
        next_ids: this.txFromJSON<Ids>,
        get_offer: this.txFromJSON<Option<Offer>>,
        get_trade: this.txFromJSON<Option<Trade>>,
        is_paused: this.txFromJSON<boolean>,
        reconcile: this.txFromJSON<Reconcile>,
        get_config: this.txFromJSON<Config>,
        post_offer: this.txFromJSON<Result<u64>>,
        set_params: this.txFromJSON<Result<void>>,
        set_paused: this.txFromJSON<Result<void>>,
        margin_call: this.txFromJSON<Result<void>>,
        cancel_offer: this.txFromJSON<Result<void>>,
        release_hold: this.txFromJSON<Result<void>>,
        claim_default: this.txFromJSON<Result<void>>,
        list_offer_ids: this.txFromJSON<Array<u64>>,
        list_trade_ids: this.txFromJSON<Array<u64>>,
        set_cash_token: this.txFromJSON<Result<void>>,
        set_collateral: this.txFromJSON<Result<void>>,
        get_cash_config: this.txFromJSON<Option<CashConfig>>,
        get_collateral_config: this.txFromJSON<Option<CollateralConfig>>
  }
}