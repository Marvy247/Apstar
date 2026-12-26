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
    contractId: "CBZ5X6LDTW7B25MSITGWTNRQRPJX4MCBK2B7LSTM7NEY7TGZVNB6UEPW",
  }
} as const

/**
 * SEP-40 asset selector (mirrored by the desk so it has no crate dependency).
 */
export type Asset = {tag: "Stellar", values: readonly [string]} | {tag: "Other", values: readonly [string]};




/**
 * SEP-40 price point.
 */
export interface PriceData {
  price: i128;
  timestamp: u64;
}


export interface SeriesMeta {
  count: u32;
  latest_price: i128;
  latest_ts: u64;
}



export interface OracleConfig {
  admin: string;
  /**
 * Immutable after construction.
 */
decimals: u32;
  /**
 * How far in the future a publisher timestamp may be.
 */
max_future_skew_secs: u64;
  /**
 * Maximum retained points per asset.
 */
max_history: u32;
  /**
 * 0 disables the move guard.
 */
max_move_bps: u32;
  /**
 * Immutable after construction.
 */
resolution: u32;
}



/**
 * Oracle errors. Codes are frozen by doc 04 §5; append only.
 */
export const Errors = {
  1: {message:"AlreadyInitialized"},
  2: {message:"NotInitialized"},
  3: {message:"Unauthorized"},
  4: {message:"AssetNotRegistered"},
  5: {message:"AssetAlreadyRegistered"},
  6: {message:"TooManyAssets"},
  7: {message:"PriceNotPositive"},
  8: {message:"FutureTimestamp"},
  9: {message:"PriceMoveTooLarge"},
  10: {message:"InvalidParam"},
  11: {message:"MathOverflow"}
}

export interface Client {
  /**
   * Construct and simulate a base transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  base: (options?: MethodOptions) => Promise<AssembledTransaction<Asset>>

  /**
   * Construct and simulate a price transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  price: ({asset, timestamp}: {asset: Asset, timestamp: u64}, options?: MethodOptions) => Promise<AssembledTransaction<Option<PriceData>>>

  /**
   * Construct and simulate a assets transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  assets: (options?: MethodOptions) => Promise<AssembledTransaction<Array<Asset>>>

  /**
   * Construct and simulate a prices transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  prices: ({asset, records}: {asset: Asset, records: u32}, options?: MethodOptions) => Promise<AssembledTransaction<Option<Array<PriceData>>>>

  /**
   * Construct and simulate a series transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  series: ({asset}: {asset: Asset}, options?: MethodOptions) => Promise<AssembledTransaction<Option<SeriesMeta>>>

  /**
   * Construct and simulate a upgrade transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  upgrade: ({admin, new_wasm_hash}: {admin: string, new_wasm_hash: Buffer}, options?: MethodOptions) => Promise<AssembledTransaction<Result<void>>>

  /**
   * Construct and simulate a decimals transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  decimals: (options?: MethodOptions) => Promise<AssembledTransaction<u32>>

  /**
   * Construct and simulate a lastprice transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  lastprice: ({asset}: {asset: Asset}, options?: MethodOptions) => Promise<AssembledTransaction<Option<PriceData>>>

  /**
   * Construct and simulate a set_admin transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  set_admin: ({admin, new_admin}: {admin: string, new_admin: string}, options?: MethodOptions) => Promise<AssembledTransaction<Result<void>>>

  /**
   * Construct and simulate a set_price transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  set_price: ({admin, asset, price, timestamp}: {admin: string, asset: Asset, price: i128, timestamp: u64}, options?: MethodOptions) => Promise<AssembledTransaction<Result<void>>>

  /**
   * Construct and simulate a get_config transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  get_config: (options?: MethodOptions) => Promise<AssembledTransaction<OracleConfig>>

  /**
   * Construct and simulate a resolution transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  resolution: (options?: MethodOptions) => Promise<AssembledTransaction<u32>>

  /**
   * Construct and simulate a register_asset transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  register_asset: ({admin, asset}: {admin: string, asset: Asset}, options?: MethodOptions) => Promise<AssembledTransaction<Result<void>>>

  /**
   * Construct and simulate a set_max_move_bps transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  set_max_move_bps: ({admin, bps}: {admin: string, bps: u32}, options?: MethodOptions) => Promise<AssembledTransaction<Result<void>>>

}
export class Client extends ContractClient {
  static async deploy<T = Client>(
        /** Constructor/Initialization Args for the contract's `__constructor` method */
        {admin, decimals, resolution, max_move_bps, max_history}: {admin: string, decimals: u32, resolution: u32, max_move_bps: u32, max_history: u32},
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
    return ContractClient.deploy({admin, decimals, resolution, max_move_bps, max_history}, options)
  }
  constructor(public readonly options: ContractClientOptions) {
    super(
      new ContractSpec([ "AAAAAAAAAAAAAAAEYmFzZQAAAAAAAAABAAAH0AAAAAVBc3NldAAAAA==",
        "AAAAAAAAAAAAAAAFcHJpY2UAAAAAAAACAAAAAAAAAAVhc3NldAAAAAAAB9AAAAAFQXNzZXQAAAAAAAAAAAAACXRpbWVzdGFtcAAAAAAAAAYAAAABAAAD6AAAB9AAAAAJUHJpY2VEYXRhAAAA",
        "AAAAAAAAAAAAAAAGYXNzZXRzAAAAAAAAAAAAAQAAA+oAAAfQAAAABUFzc2V0AAAA",
        "AAAAAAAAAAAAAAAGcHJpY2VzAAAAAAACAAAAAAAAAAVhc3NldAAAAAAAB9AAAAAFQXNzZXQAAAAAAAAAAAAAB3JlY29yZHMAAAAABAAAAAEAAAPoAAAD6gAAB9AAAAAJUHJpY2VEYXRhAAAA",
        "AAAAAAAAAAAAAAAGc2VyaWVzAAAAAAABAAAAAAAAAAVhc3NldAAAAAAAB9AAAAAFQXNzZXQAAAAAAAABAAAD6AAAB9AAAAAKU2VyaWVzTWV0YQAA",
        "AAAAAAAAAAAAAAAHdXBncmFkZQAAAAACAAAAAAAAAAVhZG1pbgAAAAAAABMAAAAAAAAADW5ld193YXNtX2hhc2gAAAAAAAPuAAAAIAAAAAEAAAPpAAAAAgAAB9AAAAAFRXJyb3IAAAA=",
        "AAAAAAAAAAAAAAAIZGVjaW1hbHMAAAAAAAAAAQAAAAQ=",
        "AAAAAAAAAAAAAAAJbGFzdHByaWNlAAAAAAAAAQAAAAAAAAAFYXNzZXQAAAAAAAfQAAAABUFzc2V0AAAAAAAAAQAAA+gAAAfQAAAACVByaWNlRGF0YQAAAA==",
        "AAAAAAAAAAAAAAAJc2V0X2FkbWluAAAAAAAAAgAAAAAAAAAFYWRtaW4AAAAAAAATAAAAAAAAAAluZXdfYWRtaW4AAAAAAAATAAAAAQAAA+kAAAACAAAH0AAAAAVFcnJvcgAAAA==",
        "AAAAAAAAAAAAAAAJc2V0X3ByaWNlAAAAAAAABAAAAAAAAAAFYWRtaW4AAAAAAAATAAAAAAAAAAVhc3NldAAAAAAAB9AAAAAFQXNzZXQAAAAAAAAAAAAABXByaWNlAAAAAAAACwAAAAAAAAAJdGltZXN0YW1wAAAAAAAABgAAAAEAAAPpAAAAAgAAB9AAAAAFRXJyb3IAAAA=",
        "AAAAAAAAAAAAAAAKZ2V0X2NvbmZpZwAAAAAAAAAAAAEAAAfQAAAADE9yYWNsZUNvbmZpZw==",
        "AAAAAAAAAAAAAAAKcmVzb2x1dGlvbgAAAAAAAAAAAAEAAAAE",
        "AAAAAAAAAAAAAAANX19jb25zdHJ1Y3RvcgAAAAAAAAUAAAAAAAAABWFkbWluAAAAAAAAEwAAAAAAAAAIZGVjaW1hbHMAAAAEAAAAAAAAAApyZXNvbHV0aW9uAAAAAAAEAAAAAAAAAAxtYXhfbW92ZV9icHMAAAAEAAAAAAAAAAttYXhfaGlzdG9yeQAAAAAEAAAAAA==",
        "AAAAAAAAAAAAAAAOcmVnaXN0ZXJfYXNzZXQAAAAAAAIAAAAAAAAABWFkbWluAAAAAAAAEwAAAAAAAAAFYXNzZXQAAAAAAAfQAAAABUFzc2V0AAAAAAAAAQAAA+kAAAACAAAH0AAAAAVFcnJvcgAAAA==",
        "AAAAAAAAAAAAAAAQc2V0X21heF9tb3ZlX2JwcwAAAAIAAAAAAAAABWFkbWluAAAAAAAAEwAAAAAAAAADYnBzAAAAAAQAAAABAAAD6QAAAAIAAAfQAAAABUVycm9yAAAA",
        "AAAAAgAAAEtTRVAtNDAgYXNzZXQgc2VsZWN0b3IgKG1pcnJvcmVkIGJ5IHRoZSBkZXNrIHNvIGl0IGhhcyBubyBjcmF0ZSBkZXBlbmRlbmN5KS4AAAAAAAAAAAVBc3NldAAAAAAAAAIAAAABAAAAAAAAAAdTdGVsbGFyAAAAAAEAAAATAAAAAQAAAAAAAAAFT3RoZXIAAAAAAAABAAAAEQ==",
        "AAAABQAAAAAAAAAAAAAACFByaWNlU2V0AAAAAgAAAAZvcmFjbGUAAAAAAAlwcmljZV9zZXQAAAAAAAAEAAAAAAAAAAVhc3NldAAAAAAAB9AAAAAFQXNzZXQAAAAAAAAAAAAAAAAAAAVwcmljZQAAAAAAAAsAAAAAAAAAAAAAAAl0aW1lc3RhbXAAAAAAAAAGAAAAAAAAAAAAAAAGc291cmNlAAAAAAARAAAAAAAAAAI=",
        "AAAABQAAAAAAAAAAAAAACFVwZ3JhZGVkAAAAAgAAAAZvcmFjbGUAAAAAAAh1cGdyYWRlZAAAAAEAAAAAAAAADW5ld193YXNtX2hhc2gAAAAAAAPuAAAAIAAAAAAAAAAC",
        "AAAAAQAAABNTRVAtNDAgcHJpY2UgcG9pbnQuAAAAAAAAAAAJUHJpY2VEYXRhAAAAAAAAAgAAAAAAAAAFcHJpY2UAAAAAAAALAAAAAAAAAAl0aW1lc3RhbXAAAAAAAAAG",
        "AAAAAQAAAAAAAAAAAAAAClNlcmllc01ldGEAAAAAAAMAAAAAAAAABWNvdW50AAAAAAAABAAAAAAAAAAMbGF0ZXN0X3ByaWNlAAAACwAAAAAAAAAJbGF0ZXN0X3RzAAAAAAAABg==",
        "AAAABQAAAAAAAAAAAAAACk1heE1vdmVTZXQAAAAAAAIAAAAGb3JhY2xlAAAAAAAMbWF4X21vdmVfc2V0AAAAAQAAAAAAAAADYnBzAAAAAAQAAAAAAAAAAg==",
        "AAAAAQAAAAAAAAAAAAAADE9yYWNsZUNvbmZpZwAAAAYAAAAAAAAABWFkbWluAAAAAAAAEwAAAB1JbW11dGFibGUgYWZ0ZXIgY29uc3RydWN0aW9uLgAAAAAAAAhkZWNpbWFscwAAAAQAAAAzSG93IGZhciBpbiB0aGUgZnV0dXJlIGEgcHVibGlzaGVyIHRpbWVzdGFtcCBtYXkgYmUuAAAAABRtYXhfZnV0dXJlX3NrZXdfc2VjcwAAAAYAAAAiTWF4aW11bSByZXRhaW5lZCBwb2ludHMgcGVyIGFzc2V0LgAAAAAAC21heF9oaXN0b3J5AAAAAAQAAAAaMCBkaXNhYmxlcyB0aGUgbW92ZSBndWFyZC4AAAAAAAxtYXhfbW92ZV9icHMAAAAEAAAAHUltbXV0YWJsZSBhZnRlciBjb25zdHJ1Y3Rpb24uAAAAAAAACnJlc29sdXRpb24AAAAAAAQ=",
        "AAAABQAAAAAAAAAAAAAADEFkbWluQ2hhbmdlZAAAAAIAAAAGb3JhY2xlAAAAAAANYWRtaW5fY2hhbmdlZAAAAAAAAAEAAAAAAAAACW5ld19hZG1pbgAAAAAAABMAAAAAAAAAAg==",
        "AAAABQAAAAAAAAAAAAAAD0Fzc2V0UmVnaXN0ZXJlZAAAAAACAAAABm9yYWNsZQAAAAAAEGFzc2V0X3JlZ2lzdGVyZWQAAAABAAAAAAAAAAVhc3NldAAAAAAAB9AAAAAFQXNzZXQAAAAAAAAAAAAAAg==",
        "AAAABAAAADtPcmFjbGUgZXJyb3JzLiBDb2RlcyBhcmUgZnJvemVuIGJ5IGRvYyAwNCDCpzU7IGFwcGVuZCBvbmx5LgAAAAAAAAAABUVycm9yAAAAAAAACwAAAAAAAAASQWxyZWFkeUluaXRpYWxpemVkAAAAAAABAAAAAAAAAA5Ob3RJbml0aWFsaXplZAAAAAAAAgAAAAAAAAAMVW5hdXRob3JpemVkAAAAAwAAAAAAAAASQXNzZXROb3RSZWdpc3RlcmVkAAAAAAAEAAAAAAAAABZBc3NldEFscmVhZHlSZWdpc3RlcmVkAAAAAAAFAAAAAAAAAA1Ub29NYW55QXNzZXRzAAAAAAAABgAAAAAAAAAQUHJpY2VOb3RQb3NpdGl2ZQAAAAcAAAAAAAAAD0Z1dHVyZVRpbWVzdGFtcAAAAAAIAAAAAAAAABFQcmljZU1vdmVUb29MYXJnZQAAAAAAAAkAAAAAAAAADEludmFsaWRQYXJhbQAAAAoAAAAAAAAADE1hdGhPdmVyZmxvdwAAAAs=" ]),
      options
    )
  }
  public readonly fromJSON = {
    base: this.txFromJSON<Asset>,
        price: this.txFromJSON<Option<PriceData>>,
        assets: this.txFromJSON<Array<Asset>>,
        prices: this.txFromJSON<Option<Array<PriceData>>>,
        series: this.txFromJSON<Option<SeriesMeta>>,
        upgrade: this.txFromJSON<Result<void>>,
        decimals: this.txFromJSON<u32>,
        lastprice: this.txFromJSON<Option<PriceData>>,
        set_admin: this.txFromJSON<Result<void>>,
        set_price: this.txFromJSON<Result<void>>,
        get_config: this.txFromJSON<OracleConfig>,
        resolution: this.txFromJSON<u32>,
        register_asset: this.txFromJSON<Result<void>>,
        set_max_move_bps: this.txFromJSON<Result<void>>
  }
}