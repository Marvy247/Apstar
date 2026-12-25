//! Desk types, constants, storage keys and event payloads.

use soroban_sdk::{contractevent, contracttype, Address, BytesN, Symbol, Vec};

// ---------------------------------------------------------------------------
// Constants (docs/02 §6.1)
// ---------------------------------------------------------------------------

pub const BPS_DENOM: i128 = 10_000;
pub const SECONDS_PER_YEAR_ACTUAL_360: i128 = 31_104_000;
pub const DAY_SECS: u64 = 86_400;
pub const MIN_TERM_SECS: u64 = 60;
pub const MAX_TERM_SECS: u64 = 31_536_000;
pub const MAX_RATE_BPS: u32 = 10_000;
pub const MAX_FEE_BPS: u32 = 5_000;
pub const MAX_HAIRCUT_BPS: u32 = 9_000;
pub const MAX_AMOUNT: i128 = 10_000_000_000_000_000_000_000_000_000_000_000;
pub const MAX_ORACLE_AGE_CEIL: u64 = 604_800;
pub const CONTRACT_VERSION: u32 = 1;
pub const MAX_LIST_LIMIT: u32 = 50;
pub const MAX_STATS_SCAN: u64 = 200;
pub const MIN_NAV_AGE_SECS: u64 = 60;
pub const MAX_GRACE_SECS: u64 = 30 * DAY_SECS;
pub const MAX_HOLD_TIMEOUT_SECS: u64 = 365 * DAY_SECS;
pub const MIN_HOLD_TIMEOUT_SECS: u64 = 3_600;
pub const MAX_MARGIN_DEADLINE_SECS: u64 = 30 * DAY_SECS;
pub const MIN_MARGIN_DEADLINE_SECS: u64 = 60;

// ---------------------------------------------------------------------------
// Storage keys (docs/03 §3.1)
// ---------------------------------------------------------------------------

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub enum DataKey {
    Config,
    Paused,
    NextOfferId,
    NextTradeId,
    Cash(Address),
    Collateral(Address),
    Escrowed(Address),
    /// Running sum of every per-token escrow entry. Added for `stats()`;
    /// it is derived state and never trusted for value movement.
    EscrowTotal,
    Offer(u64),
    Trade(u64),
}

// ---------------------------------------------------------------------------
// Configuration
// ---------------------------------------------------------------------------

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct DeskParams {
    pub max_nav_age_secs: u64,
    pub grace_secs: u64,
    pub margin_deadline_secs: u64,
    pub hold_timeout_secs: u64,
    pub min_accrual_secs: u64,
    pub min_principal: i128,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Config {
    pub admin: Address,
    pub fee_bps: u32,
    pub fee_recipient: Address,
    pub params: DeskParams,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct CashConfig {
    pub token: Address,
    pub decimals: u32,
    pub enabled: bool,
}

/// SEP-40 asset selector, mirrored so the desk does not depend on the oracle crate.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub enum Asset {
    Stellar(Address),
    Other(Symbol),
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct PriceData {
    pub price: i128,
    pub timestamp: u64,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct CollateralConfig {
    pub token: Address,
    pub oracle: Address,
    pub asset: Asset,
    pub decimals: u32,
    pub nav_decimals: u32,
    pub maintenance_bps: u32,
    pub max_haircut_bps: u32,
    pub max_nav_age_secs: u64,
    pub enabled: bool,
}

// ---------------------------------------------------------------------------
// Offers and trades
// ---------------------------------------------------------------------------

#[contracttype]
#[derive(Clone, Copy, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum OfferStatus {
    Open = 0,
    Cancelled = 1,
    Filled = 2,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Offer {
    pub id: u64,
    pub maker: Address,
    pub cash_token: Address,
    pub collateral_token: Address,
    pub principal_max: i128,
    pub principal_remaining: i128,
    pub min_fill: i128,
    pub rate_bps: u32,
    pub haircut_bps: u32,
    pub term_secs: u64,
    pub expiry_ts: u64,
    pub posted_ts: u64,
    pub status: OfferStatus,
}

#[contracttype]
#[derive(Clone, Copy, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum TradeStatus {
    Open = 0,
    MarginCalled = 1,
    Closed = 2,
    Defaulted = 3,
}

#[contracttype]
#[derive(Clone, Copy, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum HoldReason {
    DeliveryUnauthorized = 0,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Hold {
    pub beneficiary: Address,
    pub fallback: Address,
    pub amount: i128,
    pub since: u64,
    pub timeout_secs: u64,
    pub reason: HoldReason,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Trade {
    pub id: u64,
    pub offer_id: u64,
    pub lender: Address,
    pub borrower: Address,
    pub cash_token: Address,
    pub collateral_token: Address,
    pub principal: i128,
    pub collateral_amount: i128,
    pub rate_bps: u32,
    pub haircut_bps: u32,
    pub nav_open: i128,
    pub nav_decimals: u32,
    pub cash_decimals: u32,
    pub collateral_decimals: u32,
    pub maintenance_bps: u32,
    pub open_ts: u64,
    pub last_accrual_ts: u64,
    pub maturity_ts: u64,
    pub status: TradeStatus,
    pub margin_deadline_ts: u64,
    pub interest_paid: i128,
    pub fee_paid: i128,
    pub holds: Vec<Hold>,
    pub closed_ts: u64,
}

// ---------------------------------------------------------------------------
// Read models
// ---------------------------------------------------------------------------

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Quote {
    pub trade_id: u64,
    pub status: TradeStatus,
    pub principal: i128,
    pub accrued_interest: i128,
    pub fee: i128,
    pub debt: i128,
    pub collateral_amount: i128,
    pub nav: i128,
    pub nav_ts: u64,
    pub nav_age_secs: u64,
    pub nav_stale: bool,
    pub nav_decimals: u32,
    pub collateral_value: i128,
    pub ratio_bps: u32,
    pub required_value: i128,
    pub top_up_needed: i128,
    pub maturity_ts: u64,
    pub seconds_to_maturity: u64,
    pub margin_deadline_ts: u64,
    pub can_close: bool,
    pub can_margin_call: bool,
    pub can_top_up: bool,
    pub can_claim_default: bool,
    pub can_roll: bool,
    pub holds: Vec<Hold>,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Stats {
    pub offers_total: u64,
    pub offers_open: u64,
    pub trades_total: u64,
    pub trades_open: u64,
    pub principal_open: i128,
    pub collateral_open: i128,
    pub escrowed_total: i128,
    pub fee_bps: u32,
    pub paused: bool,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Ids {
    pub next_offer_id: u64,
    pub next_trade_id: u64,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Reconcile {
    pub balance: i128,
    pub escrowed: i128,
}

// ---------------------------------------------------------------------------
// Events (docs/02 §10). Payloads are typed structs so bindings stay useful.
// ---------------------------------------------------------------------------

#[contractevent(topics = ["apstar", "initialized"])]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Initialized {
    pub admin: Address,
    pub fee_bps: u32,
    pub fee_recipient: Address,
    pub max_nav_age_secs: u64,
}

#[contractevent(topics = ["apstar", "cash_set"])]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct CashSet {
    pub token: Address,
    pub decimals: u32,
    pub enabled: bool,
}

#[contractevent(topics = ["apstar", "collateral_set"])]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct CollateralSet {
    pub token: Address,
    pub oracle: Address,
    pub asset: Asset,
    pub maintenance_bps: u32,
    pub max_haircut_bps: u32,
    pub enabled: bool,
}

#[contractevent(topics = ["apstar", "offer_posted"])]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct OfferPosted {
    pub offer_id: u64,
    pub maker: Address,
    pub cash_token: Address,
    pub collateral_token: Address,
    pub principal_max: i128,
    pub min_fill: i128,
    pub rate_bps: u32,
    pub haircut_bps: u32,
    pub term_secs: u64,
    pub expiry_ts: u64,
}

#[contractevent(topics = ["apstar", "offer_cancelled"])]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct OfferCancelled {
    pub offer_id: u64,
    pub maker: Address,
    pub refund: i128,
}

#[contractevent(topics = ["apstar", "trade_opened"])]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct TradeOpened {
    pub trade_id: u64,
    pub offer_id: u64,
    pub lender: Address,
    pub borrower: Address,
    pub principal: i128,
    pub collateral_amount: i128,
    pub nav: i128,
    pub rate_bps: u32,
    pub haircut_bps: u32,
    pub maturity_ts: u64,
}

#[contractevent(topics = ["apstar", "margin_called"])]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct MarginCalled {
    pub trade_id: u64,
    pub nav: i128,
    pub ratio_bps: u32,
    pub deadline_ts: u64,
}

#[contractevent(topics = ["apstar", "collateral_topped"])]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct CollateralTopped {
    pub trade_id: u64,
    pub amount: i128,
    pub collateral_amount: i128,
    pub ratio_bps: u32,
}

#[contractevent(topics = ["apstar", "trade_closed"])]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct TradeClosed {
    pub trade_id: u64,
    pub principal: i128,
    pub interest: i128,
    pub fee: i128,
    pub nav: i128,
    pub holds: u32,
}

#[contractevent(topics = ["apstar", "trade_rolled"])]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct TradeRolled {
    pub trade_id: u64,
    pub old_rate_bps: u32,
    pub new_rate_bps: u32,
    pub interest_paid: i128,
    pub fee_paid: i128,
    pub maturity_ts: u64,
}

#[contractevent(topics = ["apstar", "trade_defaulted"])]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct TradeDefaulted {
    pub trade_id: u64,
    pub nav: i128,
    pub debt: i128,
    pub lender_collateral: i128,
    pub borrower_excess: i128,
    pub shortfall: i128,
    pub holds: u32,
}

#[contractevent(topics = ["apstar", "hold_released"])]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct HoldReleased {
    pub trade_id: u64,
    pub index: u32,
    pub beneficiary: Address,
    pub amount: i128,
    pub fallback_used: bool,
}

#[contractevent(topics = ["apstar", "fee_set"])]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct FeeSet {
    pub fee_bps: u32,
    pub fee_recipient: Address,
}

#[contractevent(topics = ["apstar", "params_set"])]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct ParamsSet {
    pub max_nav_age_secs: u64,
    pub grace_secs: u64,
    pub margin_deadline_secs: u64,
    pub hold_timeout_secs: u64,
    pub min_accrual_secs: u64,
}

#[contractevent(topics = ["apstar", "paused"])]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct PausedChanged {
    pub paused: bool,
}

#[contractevent(topics = ["apstar", "upgraded"])]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Upgraded {
    pub new_wasm_hash: BytesN<32>,
    pub ledger: u32,
}
