//! SEP-40 consumer client and NAV freshness checks.

use soroban_sdk::{contractclient, Address, Env};

use crate::errors::Error;
use crate::types::{Asset, CollateralConfig, PriceData};

/// Minimal SEP-40 consumer surface. The same generated client works against
/// `apstar_oracle`, Reflector or RedStone because only these two calls are made.
#[allow(dead_code)]
#[contractclient(name = "Sep40Client")]
pub trait Sep40 {
    fn decimals(env: Env) -> u32;
    fn lastprice(env: Env, asset: Asset) -> Option<PriceData>;
}

/// Last published price without a freshness check. Used by `quote()` so it can
/// report *why* an action is unavailable instead of reverting.
pub fn last_price(env: &Env, cfg: &CollateralConfig) -> Result<PriceData, Error> {
    let client = Sep40Client::new(env, &cfg.oracle);
    let price = client.lastprice(&cfg.asset).ok_or(Error::NoPrice)?;
    if price.price <= 0 {
        return Err(Error::PriceNotPositive);
    }
    Ok(price)
}

/// Price that is safe to use for a risk-increasing action. Fails closed on a
/// missing, non-positive, future-dated or too-old point.
pub fn fresh_price(
    env: &Env,
    cfg: &CollateralConfig,
    now: u64,
    global_max_age: u64,
) -> Result<PriceData, Error> {
    let price = last_price(env, cfg)?;
    if price.timestamp > now {
        return Err(Error::StalePrice);
    }
    let max_age = if cfg.max_nav_age_secs > 0 { cfg.max_nav_age_secs } else { global_max_age };
    if now.saturating_sub(price.timestamp) > max_age {
        return Err(Error::StalePrice);
    }
    Ok(price)
}

pub fn max_age(cfg: &CollateralConfig, global_max_age: u64) -> u64 {
    if cfg.max_nav_age_secs > 0 {
        cfg.max_nav_age_secs
    } else {
        global_max_age
    }
}

/// Oracle decimals are cached at registration so a feed cannot change the
/// meaning of an open trade by upgrading.
pub fn oracle_decimals(env: &Env, oracle: &Address) -> Result<u32, Error> {
    let decimals = Sep40Client::new(env, oracle).decimals();
    if decimals > 30 {
        return Err(Error::InvalidParam);
    }
    Ok(decimals)
}
