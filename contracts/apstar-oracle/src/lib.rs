#![no_std]
#![allow(clippy::too_many_arguments, clippy::collapsible_if)]

use soroban_sdk::{contract, contractimpl, panic_with_error, Address, BytesN, Env, IntoVal, Symbol, Val, Vec};

mod errors;
mod storage;
mod types;

#[cfg(test)]
mod test;

pub use errors::Error;
pub use types::*;

use storage as st;

/// Apstar demo NAV feed. Implements the SEP-40 consumer interface exactly as
/// specified in docs/04; the desk reads it through the same client it would use
/// for Reflector or RedStone.
#[contract]
pub struct ApstarOracle;

#[contractimpl]
impl ApstarOracle {
    pub fn __constructor(
        env: Env,
        admin: Address,
        decimals: u32,
        resolution: u32,
        max_move_bps: u32,
        max_history: u32,
    ) {
        if decimals > MAX_DECIMALS
            || resolution < MIN_RESOLUTION
            || resolution > MAX_RESOLUTION
            || max_move_bps > MAX_MOVE_BPS
            || max_history < MIN_HISTORY
            || max_history > MAX_HISTORY
        {
            panic_with_error!(&env, Error::InvalidParam);
        }

        let config = OracleConfig {
            admin,
            decimals,
            resolution,
            max_move_bps,
            max_history,
            max_future_skew_secs: MAX_FUTURE_SKEW_SECS,
        };
        st::set_config(&env, &config);
        st::set_assets(&env, Vec::new(&env));
        st::bump_instance(&env);
    }

    // ---------------------------------------------------------------------
    // Admin
    // ---------------------------------------------------------------------

    pub fn register_asset(env: Env, admin: Address, asset: Asset) -> Result<(), Error> {
        require_admin(&env, &admin)?;
        let mut assets = st::assets(&env);
        if assets.len() >= MAX_ASSETS {
            return Err(Error::TooManyAssets);
        }
        if st::is_registered(&env, &asset) {
            return Err(Error::AssetAlreadyRegistered);
        }
        assets.push_back(asset.clone());
        st::set_assets(&env, assets);
        st::bump_instance(&env);

        env.events()
            .publish(topics(&env, "asset_registered"), AssetRegistered { asset });
        Ok(())
    }

    pub fn set_price(
        env: Env,
        admin: Address,
        asset: Asset,
        price: i128,
        timestamp: u64,
    ) -> Result<(), Error> {
        require_admin(&env, &admin)?;
        let config = st::config(&env);
        if !st::is_registered(&env, &asset) {
            return Err(Error::AssetNotRegistered);
        }
        if price <= 0 {
            return Err(Error::PriceNotPositive);
        }

        let now = env.ledger().timestamp();
        if timestamp > now.saturating_add(config.max_future_skew_secs) {
            return Err(Error::FutureTimestamp);
        }

        let resolution = config.resolution as u64;
        let ts = (timestamp / resolution) * resolution;
        let previous = st::series(&env, &asset);

        if config.max_move_bps > 0 {
            if let Some(meta) = &previous {
                if meta.count > 0 && ts >= meta.latest_ts && meta.latest_price > 0 {
                    let diff = if price >= meta.latest_price {
                        price.checked_sub(meta.latest_price).ok_or(Error::MathOverflow)?
                    } else {
                        meta.latest_price.checked_sub(price).ok_or(Error::MathOverflow)?
                    };
                    let delta_bps = diff
                        .checked_mul(10_000)
                        .ok_or(Error::MathOverflow)?
                        .checked_div(meta.latest_price)
                        .ok_or(Error::MathOverflow)?;
                    if delta_bps > config.max_move_bps as i128 {
                        return Err(Error::PriceMoveTooLarge);
                    }
                }
            }
        }

        let point = PriceData { price, timestamp: ts };
        let existed = st::point(&env, &asset, ts).is_some();
        st::set_point(&env, &asset, &point);

        let (mut latest_ts, mut latest_price, mut count) = match &previous {
            Some(meta) => (meta.latest_ts, meta.latest_price, meta.count),
            None => (0u64, 0i128, 0u32),
        };
        if ts >= latest_ts {
            latest_ts = ts;
            latest_price = price;
        }
        if !existed {
            count = count.saturating_add(1);
        }

        if count > config.max_history {
            let cutoff = latest_ts.saturating_sub((config.max_history as u64) * resolution);
            if st::remove_point(&env, &asset, cutoff) {
                count = count.saturating_sub(1);
            }
        }

        st::set_series(
            &env,
            &asset,
            &SeriesMeta { latest_ts, latest_price, count },
        );
        st::bump_instance(&env);

        env.events().publish(
            topics(&env, "price_set"),
            PriceSet { asset, price, timestamp: ts, source: Symbol::new(&env, "manual") },
        );
        Ok(())
    }

    pub fn set_max_move_bps(env: Env, admin: Address, bps: u32) -> Result<(), Error> {
        require_admin(&env, &admin)?;
        if bps > MAX_MOVE_BPS {
            return Err(Error::InvalidParam);
        }
        let mut config = st::config(&env);
        config.max_move_bps = bps;
        st::set_config(&env, &config);
        st::bump_instance(&env);
        env.events().publish(topics(&env, "max_move_set"), MaxMoveSet { bps });
        Ok(())
    }

    pub fn set_admin(env: Env, admin: Address, new_admin: Address) -> Result<(), Error> {
        require_admin(&env, &admin)?;
        let mut config = st::config(&env);
        config.admin = new_admin.clone();
        st::set_config(&env, &config);
        st::bump_instance(&env);
        env.events()
            .publish(topics(&env, "admin_changed"), AdminChanged { new_admin });
        Ok(())
    }

    pub fn upgrade(env: Env, admin: Address, new_wasm_hash: BytesN<32>) -> Result<(), Error> {
        require_admin(&env, &admin)?;
        env.deployer().update_current_contract_wasm(new_wasm_hash.clone());
        st::bump_instance(&env);
        env.events().publish(topics(&env, "upgraded"), Upgraded { new_wasm_hash });
        Ok(())
    }

    // ---------------------------------------------------------------------
    // SEP-40 views
    // ---------------------------------------------------------------------

    pub fn get_config(env: Env) -> OracleConfig {
        st::config(&env)
    }

    pub fn series(env: Env, asset: Asset) -> Option<SeriesMeta> {
        if !st::is_registered(&env, &asset) {
            return None;
        }
        st::series(&env, &asset)
    }

    pub fn base(env: Env) -> Asset {
        Asset::Other(Symbol::new(&env, "USD"))
    }

    pub fn assets(env: Env) -> Vec<Asset> {
        st::assets(&env)
    }

    pub fn decimals(env: Env) -> u32 {
        st::config(&env).decimals
    }

    pub fn resolution(env: Env) -> u32 {
        st::config(&env).resolution
    }

    pub fn price(env: Env, asset: Asset, timestamp: u64) -> Option<PriceData> {
        if !st::is_registered(&env, &asset) {
            return None;
        }
        let resolution = st::config(&env).resolution as u64;
        let ts = (timestamp / resolution) * resolution;
        st::point(&env, &asset, ts)
    }

    pub fn prices(env: Env, asset: Asset, records: u32) -> Option<Vec<PriceData>> {
        if !st::is_registered(&env, &asset) {
            return None;
        }
        let config = st::config(&env);
        let wanted = records.clamp(1, 100);
        let mut out = Vec::new(&env);
        let Some(meta) = st::series(&env, &asset) else {
            return Some(out);
        };

        let step = config.resolution as u64;
        let mut ts = meta.latest_ts;
        let mut visited: u32 = 0;
        while out.len() < wanted && visited < config.max_history && ts > 0 {
            if let Some(point) = st::point(&env, &asset, ts) {
                out.push_back(point);
            }
            visited = visited.saturating_add(1);
            ts = ts.saturating_sub(step);
        }
        Some(out)
    }

    pub fn lastprice(env: Env, asset: Asset) -> Option<PriceData> {
        if !st::is_registered(&env, &asset) {
            return None;
        }
        let meta = st::series(&env, &asset)?;
        st::point(&env, &asset, meta.latest_ts)
    }
}

// -------------------------------------------------------------------------
// Helpers
// -------------------------------------------------------------------------

fn require_admin(env: &Env, admin: &Address) -> Result<(), Error> {
    let config = st::config(env);
    if &config.admin != admin {
        return Err(Error::Unauthorized);
    }
    admin.require_auth();
    Ok(())
}

fn namespace(env: &Env) -> Symbol {
    Symbol::new(env, "oracle")
}

fn evt(env: &Env, name: &str) -> Symbol {
    Symbol::new(env, name)
}

/// `publish` accepts `Vec<Val>` as the topics list.
fn topics(env: &Env, name: &str) -> Vec<Val> {
    let mut topics = Vec::new(env);
    topics.push_back(namespace(env).into_val(env));
    topics.push_back(evt(env, name).into_val(env));
    topics
}
