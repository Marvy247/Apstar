//! Oracle storage helpers and TTL bumps.

use soroban_sdk::{panic_with_error, Env, Vec};

use crate::errors::Error;
use crate::types::{Asset, DataKey, OracleConfig, PriceData, SeriesMeta};

pub const LEDGER_SECS: u64 = 5;
pub const DAY: u64 = 86_400;
pub const THIRTY_DAYS: u64 = 30 * DAY;
pub const HALF_YEAR: u64 = 180 * DAY;
pub const YEAR: u64 = 365 * DAY;

pub fn secs_to_ledgers(secs: u64) -> u32 {
    (secs / LEDGER_SECS).max(1).min(u32::MAX as u64) as u32
}

pub fn config(env: &Env) -> OracleConfig {
    env.storage()
        .instance()
        .get(&DataKey::Config)
        .unwrap_or_else(|| panic_with_error!(env, Error::NotInitialized))
}

pub fn set_config(env: &Env, config: &OracleConfig) {
    env.storage().instance().set(&DataKey::Config, config);
}

pub fn assets(env: &Env) -> Vec<Asset> {
    env.storage().instance().get(&DataKey::Assets).unwrap_or_else(|| Vec::new(env))
}

pub fn set_assets(env: &Env, assets: Vec<Asset>) {
    env.storage().instance().set(&DataKey::Assets, &assets);
}

pub fn series(env: &Env, asset: &Asset) -> Option<SeriesMeta> {
    env.storage().persistent().get(&DataKey::Series(asset.clone()))
}

pub fn set_series(env: &Env, asset: &Asset, meta: &SeriesMeta) {
    let key = DataKey::Series(asset.clone());
    env.storage().persistent().set(&key, meta);
    env.storage().persistent().extend_ttl(&key, secs_to_ledgers(THIRTY_DAYS), secs_to_ledgers(YEAR));
}

pub fn point(env: &Env, asset: &Asset, ts: u64) -> Option<PriceData> {
    env.storage().persistent().get(&DataKey::Point(asset.clone(), ts))
}

pub fn set_point(env: &Env, asset: &Asset, point: &PriceData) {
    let key = DataKey::Point(asset.clone(), point.timestamp);
    env.storage().persistent().set(&key, point);
    env.storage().persistent().extend_ttl(&key, secs_to_ledgers(THIRTY_DAYS), secs_to_ledgers(YEAR));
}

pub fn remove_point(env: &Env, asset: &Asset, ts: u64) -> bool {
    let key = DataKey::Point(asset.clone(), ts);
    let existed = env.storage().persistent().has(&key);
    if existed {
        env.storage().persistent().remove(&key);
    }
    existed
}

pub fn bump_instance(env: &Env) {
    env.storage().instance().extend_ttl(secs_to_ledgers(THIRTY_DAYS), secs_to_ledgers(HALF_YEAR));
}

pub fn is_registered(env: &Env, asset: &Asset) -> bool {
    for candidate in assets(env).iter() {
        if &candidate == asset {
            return true;
        }
    }
    false
}
