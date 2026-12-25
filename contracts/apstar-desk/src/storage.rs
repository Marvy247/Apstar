//! Storage keys, registries, escrow ledger and TTL bumps.

use soroban_sdk::{panic_with_error, Address, Env};

use crate::errors::Error;
use crate::types::{CashConfig, CollateralConfig, Config, DataKey, DeskParams, Offer, Trade};

pub const LEDGER_SECS: u64 = 5;
pub const THIRTY_DAYS: u64 = 30 * 86_400;
pub const NINETY_DAYS: u64 = 90 * 86_400;
pub const SIXTY_DAYS: u64 = 60 * 86_400;
pub const HALF_YEAR: u64 = 180 * 86_400;

pub fn secs_to_ledgers(secs: u64) -> u32 {
    (secs / LEDGER_SECS).max(1).min(u32::MAX as u64) as u32
}

// ---------------------------------------------------------------------------
// Config and pause flag
// ---------------------------------------------------------------------------

pub fn config(env: &Env) -> Config {
    env.storage()
        .instance()
        .get(&DataKey::Config)
        .unwrap_or_else(|| panic_with_error!(env, Error::NotInitialized))
}

pub fn set_config(env: &Env, config: &Config) {
    env.storage().instance().set(&DataKey::Config, config);
}

pub fn is_paused(env: &Env) -> bool {
    env.storage().instance().get(&DataKey::Paused).unwrap_or(false)
}

pub fn set_paused(env: &Env, paused: bool) {
    env.storage().instance().set(&DataKey::Paused, &paused);
}

pub fn set_params(env: &Env, params: &DeskParams) {
    let mut config = config(env);
    config.params = params.clone();
    set_config(env, &config);
}

// ---------------------------------------------------------------------------
// Counters
// ---------------------------------------------------------------------------

pub fn next_offer_id(env: &Env) -> u64 {
    env.storage().instance().get(&DataKey::NextOfferId).unwrap_or(1)
}

pub fn next_trade_id(env: &Env) -> u64 {
    env.storage().instance().get(&DataKey::NextTradeId).unwrap_or(1)
}

pub fn bump_offer_id(env: &Env) -> u64 {
    let id = next_offer_id(env);
    env.storage().instance().set(&DataKey::NextOfferId, &(id + 1));
    id
}

pub fn bump_trade_id(env: &Env) -> u64 {
    let id = next_trade_id(env);
    env.storage().instance().set(&DataKey::NextTradeId, &(id + 1));
    id
}

// ---------------------------------------------------------------------------
// Registry
// ---------------------------------------------------------------------------

pub fn cash(env: &Env, token: &Address) -> Option<CashConfig> {
    env.storage().persistent().get(&DataKey::Cash(token.clone()))
}

pub fn set_cash(env: &Env, token: &Address, cfg: &CashConfig) {
    let key = DataKey::Cash(token.clone());
    env.storage().persistent().set(&key, cfg);
    env.storage().persistent().extend_ttl(&key, secs_to_ledgers(SIXTY_DAYS), secs_to_ledgers(HALF_YEAR));
}

pub fn collateral(env: &Env, token: &Address) -> Option<CollateralConfig> {
    env.storage().persistent().get(&DataKey::Collateral(token.clone()))
}

pub fn set_collateral(env: &Env, token: &Address, cfg: &CollateralConfig) {
    let key = DataKey::Collateral(token.clone());
    env.storage().persistent().set(&key, cfg);
    env.storage().persistent().extend_ttl(&key, secs_to_ledgers(SIXTY_DAYS), secs_to_ledgers(HALF_YEAR));
}

// ---------------------------------------------------------------------------
// Offers and trades
// ---------------------------------------------------------------------------

pub fn offer(env: &Env, id: u64) -> Option<Offer> {
    env.storage().persistent().get(&DataKey::Offer(id))
}

pub fn set_offer(env: &Env, offer: &Offer) {
    let key = DataKey::Offer(offer.id);
    env.storage().persistent().set(&key, offer);
    bump_offer(env, offer);
}

pub fn trade(env: &Env, id: u64) -> Option<Trade> {
    env.storage().persistent().get(&DataKey::Trade(id))
}

pub fn set_trade(env: &Env, trade: &Trade, params: &DeskParams) {
    let key = DataKey::Trade(trade.id);
    env.storage().persistent().set(&key, trade);
    bump_trade(env, trade, params);
}

// ---------------------------------------------------------------------------
// Escrow ledger (docs/03 §3.3)
// ---------------------------------------------------------------------------

pub fn escrowed(env: &Env, token: &Address) -> i128 {
    env.storage().persistent().get(&DataKey::Escrowed(token.clone())).unwrap_or(0)
}

pub fn escrow_total(env: &Env) -> i128 {
    env.storage().instance().get(&DataKey::EscrowTotal).unwrap_or(0)
}

pub fn escrow_add(env: &Env, token: &Address, amount: i128) -> Result<(), Error> {
    let key = DataKey::Escrowed(token.clone());
    let current: i128 = env.storage().persistent().get(&key).unwrap_or(0);
    let next = current.checked_add(amount).ok_or(Error::Overflow)?;
    env.storage().persistent().set(&key, &next);
    env.storage().persistent().extend_ttl(&key, secs_to_ledgers(SIXTY_DAYS), secs_to_ledgers(HALF_YEAR));

    let total = escrow_total(env).checked_add(amount).ok_or(Error::Overflow)?;
    env.storage().instance().set(&DataKey::EscrowTotal, &total);
    Ok(())
}

pub fn escrow_sub(env: &Env, token: &Address, amount: i128) -> Result<(), Error> {
    if amount < 0 {
        return Err(Error::InvalidAmount);
    }
    let key = DataKey::Escrowed(token.clone());
    let current: i128 = env.storage().persistent().get(&key).unwrap_or(0);
    if current < amount {
        return Err(Error::InsufficientEscrow);
    }
    let next = current.checked_sub(amount).ok_or(Error::Overflow)?;
    env.storage().persistent().set(&key, &next);
    env.storage().persistent().extend_ttl(&key, secs_to_ledgers(SIXTY_DAYS), secs_to_ledgers(HALF_YEAR));

    let total = escrow_total(env).checked_sub(amount).ok_or(Error::Overflow)?;
    env.storage().instance().set(&DataKey::EscrowTotal, &total);
    Ok(())
}

// ---------------------------------------------------------------------------
// TTL
// ---------------------------------------------------------------------------

pub fn bump_instance(env: &Env) {
    env.storage().instance().extend_ttl(secs_to_ledgers(THIRTY_DAYS), secs_to_ledgers(NINETY_DAYS));
}

pub fn bump_offer(env: &Env, offer: &Offer) {
    let now = env.ledger().timestamp();
    let until = now.max(offer.expiry_ts).saturating_add(THIRTY_DAYS);
    let extend_to = secs_to_ledgers(until.saturating_sub(now)).max(secs_to_ledgers(THIRTY_DAYS) + 1);
    env.storage().persistent().extend_ttl(&DataKey::Offer(offer.id), secs_to_ledgers(THIRTY_DAYS), extend_to);
}

pub fn bump_trade(env: &Env, trade: &Trade, params: &DeskParams) {
    let now = env.ledger().timestamp();
    let until = trade
        .maturity_ts
        .saturating_add(params.grace_secs)
        .saturating_add(params.hold_timeout_secs)
        .saturating_add(THIRTY_DAYS);
    let extend_to = secs_to_ledgers(until.max(now).saturating_sub(now)).max(secs_to_ledgers(THIRTY_DAYS) + 1);
    env.storage().persistent().extend_ttl(&DataKey::Trade(trade.id), secs_to_ledgers(THIRTY_DAYS), extend_to);
}
