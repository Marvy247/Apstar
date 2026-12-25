//! Oracle types, constants and event payloads.

use soroban_sdk::{contractevent, contracttype, Address, Symbol};

/// Cap on registered assets (doc 04 §2).
pub const MAX_ASSETS: u32 = 20;
/// Cap on price decimals accepted at construction.
pub const MAX_DECIMALS: u32 = 18;
/// History bounds for the per-asset ring buffer.
pub const MIN_HISTORY: u32 = 8;
pub const MAX_HISTORY: u32 = 2_880;
/// Resolution bounds, in seconds.
pub const MIN_RESOLUTION: u32 = 1;
pub const MAX_RESOLUTION: u32 = 86_400;
/// Absolute cap for the move guard.
pub const MAX_MOVE_BPS: u32 = 10_000;
/// Tolerated publisher clock skew.
pub const MAX_FUTURE_SKEW_SECS: u64 = 60;
/// Default values used by the demo deployment.
pub const DEFAULT_DECIMALS: u32 = 14;
pub const DEFAULT_RESOLUTION: u32 = 300;
pub const DEFAULT_MAX_HISTORY: u32 = 288;

/// SEP-40 asset selector (mirrored by the desk so it has no crate dependency).
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub enum Asset {
    Stellar(Address),
    Other(Symbol),
}

/// SEP-40 price point.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct PriceData {
    pub price: i128,
    pub timestamp: u64,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct OracleConfig {
    pub admin: Address,
    /// Immutable after construction.
    pub decimals: u32,
    /// Immutable after construction.
    pub resolution: u32,
    /// 0 disables the move guard.
    pub max_move_bps: u32,
    /// Maximum retained points per asset.
    pub max_history: u32,
    /// How far in the future a publisher timestamp may be.
    pub max_future_skew_secs: u64,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct SeriesMeta {
    pub latest_ts: u64,
    pub latest_price: i128,
    pub count: u32,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub enum DataKey {
    Config,
    Assets,
    Series(Asset),
    Point(Asset, u64),
}

#[contractevent(topics = ["oracle", "asset_registered"])]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct AssetRegistered {
    pub asset: Asset,
}

#[contractevent(topics = ["oracle", "price_set"])]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct PriceSet {
    pub asset: Asset,
    pub price: i128,
    pub timestamp: u64,
    pub source: Symbol,
}

#[contractevent(topics = ["oracle", "max_move_set"])]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct MaxMoveSet {
    pub bps: u32,
}

#[contractevent(topics = ["oracle", "admin_changed"])]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct AdminChanged {
    pub new_admin: Address,
}

#[contractevent(topics = ["oracle", "upgraded"])]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Upgraded {
    pub new_wasm_hash: soroban_sdk::BytesN<32>,
}
