use soroban_sdk::{token, panic_with_error, symbol_short, Address, BytesN, Env, IntoVal, Symbol, Val, Vec};

use crate::errors::Error;
use crate::types::{
    CashConfig, CashSet, CollateralConfig, CollateralSet, Config, DeskParams, FeeSet, Initialized,
    ParamsSet, PausedChanged, Upgraded, Asset, MAX_FEE_BPS, MAX_HAIRCUT_BPS,
    MAX_HOLD_TIMEOUT_SECS, MAX_MARGIN_DEADLINE_SECS, MAX_ORACLE_AGE_CEIL, MIN_HOLD_TIMEOUT_SECS,
    MIN_MARGIN_DEADLINE_SECS, MIN_NAV_AGE_SECS, MAX_GRACE_SECS, MAX_AMOUNT,
};
use crate::storage;

pub fn constructor(
    env: &Env,
    admin: Address,
    fee_bps: u32,
    fee_recipient: Address,
    params: DeskParams,
) {
    if fee_bps > MAX_FEE_BPS {
        panic_with_error!(env, Error::FeeTooHigh);
    }
    if !valid_params(&params) {
        panic_with_error!(env, Error::InvalidParam);
    }

    let config = Config { admin: admin.clone(), fee_bps, fee_recipient: fee_recipient.clone(), params: params.clone() };
    storage::set_config(env, &config);
    storage::set_paused(env, false);
    env.storage().instance().set(&crate::types::DataKey::NextOfferId, &1u64);
    env.storage().instance().set(&crate::types::DataKey::NextTradeId, &1u64);
    env.storage().instance().set(&crate::types::DataKey::EscrowTotal, &0i128);
    storage::bump_instance(env);

    env.events().publish(
        topics(env, "initialized"),
        Initialized { admin, fee_bps, fee_recipient, max_nav_age_secs: params.max_nav_age_secs },
    );
}

pub fn valid_params(params: &DeskParams) -> bool {
    params.max_nav_age_secs >= MIN_NAV_AGE_SECS
        && params.max_nav_age_secs <= MAX_ORACLE_AGE_CEIL
        && params.grace_secs <= MAX_GRACE_SECS
        && params.margin_deadline_secs >= MIN_MARGIN_DEADLINE_SECS
        && params.margin_deadline_secs <= MAX_MARGIN_DEADLINE_SECS
        && params.hold_timeout_secs >= MIN_HOLD_TIMEOUT_SECS
        && params.hold_timeout_secs <= MAX_HOLD_TIMEOUT_SECS
        && params.min_accrual_secs <= MAX_GRACE_SECS
        && params.min_principal > 0
        && params.min_principal <= MAX_AMOUNT
}

pub fn require_admin(env: &Env, admin: &Address) -> Result<Config, Error> {
    let config = storage::config(env);
    if &config.admin != admin {
        return Err(Error::Unauthorized);
    }
    admin.require_auth();
    Ok(config)
}

pub fn require_not_paused(env: &Env) -> Result<(), Error> {
    if storage::is_paused(env) {
        Err(Error::Paused)
    } else {
        Ok(())
    }
}

pub fn set_cash_token(env: &Env, admin: Address, token_addr: Address, enabled: bool) -> Result<(), Error> {
    require_admin(env, &admin)?;
    let decimals = token::TokenClient::new(env, &token_addr).decimals();
    if decimals > 18 {
        return Err(Error::InvalidParam);
    }
    storage::set_cash(env, &token_addr, &CashConfig { token: token_addr.clone(), decimals, enabled });
    storage::bump_instance(env);
    env.events().publish(
        topics(env, "cash_set"),
        CashSet { token: token_addr, decimals, enabled },
    );
    Ok(())
}

pub fn set_collateral(
    env: &Env,
    admin: Address,
    token_addr: Address,
    oracle: Address,
    asset: Asset,
    maintenance_bps: u32,
    max_haircut_bps: u32,
    max_nav_age_secs: u64,
    enabled: bool,
) -> Result<(), Error> {
    require_admin(env, &admin)?;
    if maintenance_bps == 0
        || maintenance_bps > max_haircut_bps
        || max_haircut_bps > MAX_HAIRCUT_BPS
    {
        return Err(Error::InvalidParam);
    }
    if max_nav_age_secs != 0
        && (max_nav_age_secs < MIN_NAV_AGE_SECS || max_nav_age_secs > MAX_ORACLE_AGE_CEIL)
    {
        return Err(Error::InvalidParam);
    }

    let decimals = token::TokenClient::new(env, &token_addr).decimals();
    if decimals > 18 {
        return Err(Error::InvalidParam);
    }
    let nav_decimals = crate::oracle::oracle_decimals(env, &oracle)?;
    if nav_decimals == 0 {
        return Err(Error::InvalidParam);
    }

    let cfg = CollateralConfig {
        token: token_addr.clone(),
        oracle: oracle.clone(),
        asset: asset.clone(),
        decimals,
        nav_decimals,
        maintenance_bps,
        max_haircut_bps,
        max_nav_age_secs,
        enabled,
    };
    storage::set_collateral(env, &token_addr, &cfg);
    storage::bump_instance(env);
    env.events().publish(
        topics(env, "collateral_set"),
        CollateralSet { token: token_addr, oracle, asset, maintenance_bps, max_haircut_bps, enabled },
    );
    Ok(())
}

pub fn set_fee(env: &Env, admin: Address, fee_bps: u32, fee_recipient: Address) -> Result<(), Error> {
    let mut config = require_admin(env, &admin)?;
    if fee_bps > MAX_FEE_BPS {
        return Err(Error::FeeTooHigh);
    }
    config.fee_bps = fee_bps;
    config.fee_recipient = fee_recipient.clone();
    storage::set_config(env, &config);
    storage::bump_instance(env);
    env.events().publish(
        topics(env, "fee_set"),
        FeeSet { fee_bps, fee_recipient },
    );
    Ok(())
}

pub fn set_params(env: &Env, admin: Address, params: DeskParams) -> Result<(), Error> {
    require_admin(env, &admin)?;
    if !valid_params(&params) {
        return Err(Error::InvalidParam);
    }
    storage::set_params(env, &params);
    storage::bump_instance(env);
    env.events().publish(
        topics(env, "params_set"),
        ParamsSet {
            max_nav_age_secs: params.max_nav_age_secs,
            grace_secs: params.grace_secs,
            margin_deadline_secs: params.margin_deadline_secs,
            hold_timeout_secs: params.hold_timeout_secs,
            min_accrual_secs: params.min_accrual_secs,
        },
    );
    Ok(())
}

pub fn set_paused(env: &Env, admin: Address, paused: bool) -> Result<(), Error> {
    require_admin(env, &admin)?;
    storage::set_paused(env, paused);
    storage::bump_instance(env);
    env.events().publish(topics(env, "paused"), PausedChanged { paused });
    Ok(())
}

pub fn upgrade(env: &Env, admin: Address, new_wasm_hash: BytesN<32>) -> Result<(), Error> {
    require_admin(env, &admin)?;
    env.deployer().update_current_contract_wasm(new_wasm_hash.clone());
    let ledger = env.ledger().sequence();
    storage::bump_instance(env);
    env.events().publish(topics(env, "upgraded"), Upgraded { new_wasm_hash, ledger });
    Ok(())
}

pub fn namespace(env: &Env) -> Symbol {
    symbol_short!("apstar")
}

pub fn evt(env: &Env, name: &str) -> Symbol {
    Symbol::new(env, name)
}

/// Two-topic event key `(apstar, <name>)` as a `Vec<Val>`, which is what
/// `publish` accepts as `Topics`.
pub fn topics(env: &Env, name: &str) -> Vec<Val> {
    let mut topics = Vec::new(env);
    topics.push_back(namespace(env).into_val(env));
    topics.push_back(evt(env, name).into_val(env));
    topics
}
