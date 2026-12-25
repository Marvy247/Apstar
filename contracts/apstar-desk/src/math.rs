//! Checked I256 money math for collateral, accrual, margin and close-out (docs/02 §5).

use soroban_sdk::{Env, I256};

use crate::errors::Error;
use crate::types::{PriceData, BPS_DENOM, MAX_AMOUNT, SECONDS_PER_YEAR_ACTUAL_360};

// ---------------------------------------------------------------------------
// 256-bit widening helpers (CAP-82 checked big integers)
// ---------------------------------------------------------------------------

fn i(env: &Env, v: i128) -> I256 {
    I256::from_i128(env, v)
}

fn narrow(v: I256) -> Result<i128, Error> {
    v.to_i128().ok_or(Error::MathOverflow)
}

fn mul(a: I256, b: I256) -> Result<I256, Error> {
    a.checked_mul(&b).ok_or(Error::MathOverflow)
}

fn add(a: I256, b: I256) -> Result<I256, Error> {
    a.checked_add(&b).ok_or(Error::MathOverflow)
}

fn sub(a: I256, b: I256) -> Result<I256, Error> {
    a.checked_sub(&b).ok_or(Error::MathOverflow)
}

fn div(a: I256, b: I256) -> Result<I256, Error> {
    a.checked_div(&b).ok_or(Error::MathOverflow)
}

fn ceil_div(env: &Env, num: I256, den: I256) -> Result<i128, Error> {
    if den <= i(env, 0) {
        return Err(Error::MathOverflow);
    }
    let adjusted = add(num, sub(den.clone(), i(env, 1))?)?;
    narrow(div(adjusted, den)?)
}

fn floor_div(env: &Env, num: I256, den: I256) -> Result<i128, Error> {
    if den <= i(env, 0) {
        return Err(Error::MathOverflow);
    }
    narrow(div(num, den)?)
}

pub fn pow10(_env: &Env, exp: u32) -> Result<i128, Error> {
    if exp > 30 {
        return Err(Error::MathOverflow);
    }
    let mut value: i128 = 1;
    let mut idx = 0;
    while idx < exp {
        value = value.checked_mul(10).ok_or(Error::MathOverflow)?;
        idx += 1;
    }
    Ok(value)
}

/// ceil(a * b / c) for a, b >= 0 and c > 0.
pub fn mul_div_ceil(env: &Env, a: i128, b: i128, c: i128) -> Result<i128, Error> {
    if a < 0 || b < 0 || c <= 0 {
        return Err(Error::InvalidAmount);
    }
    if a == 0 || b == 0 {
        return Ok(0);
    }
    let product = mul(i(env, a), i(env, b))?;
    ceil_div(env, product, i(env, c))
}

/// floor(a * b / c) for a, b >= 0 and c > 0.
pub fn mul_div_floor(env: &Env, a: i128, b: i128, c: i128) -> Result<i128, Error> {
    if a < 0 || b < 0 || c <= 0 {
        return Err(Error::InvalidAmount);
    }
    if a == 0 || b == 0 {
        return Ok(0);
    }
    let product = mul(i(env, a), i(env, b))?;
    floor_div(env, product, i(env, c))
}

// ---------------------------------------------------------------------------
// Money math (docs/02 §5)
// ---------------------------------------------------------------------------

/// ceil( P * (10_000 + h) * 10^nd * 10^dc / (10_000 * N * 10^dk) )
pub fn collateral_required(
    env: &Env,
    principal: i128,
    haircut_bps: u32,
    price: &PriceData,
    nav_dec: u32,
    coll_dec: u32,
    cash_dec: u32,
) -> Result<i128, Error> {
    if principal <= 0 || principal > MAX_AMOUNT {
        return Err(Error::InvalidAmount);
    }
    if price.price <= 0 {
        return Err(Error::PriceNotPositive);
    }

    let num = mul(i(env, principal), i(env, 10_000 + haircut_bps as i128))?;
    let num = mul(num, i(env, pow10(env, nav_dec)?))?;
    let num = mul(num, i(env, pow10(env, coll_dec)?))?;

    let den = mul(i(env, 10_000), i(env, price.price))?;
    let den = mul(den, i(env, pow10(env, cash_dec)?))?;

    let result = ceil_div(env, num, den)?;
    if result <= 0 {
        return Err(Error::InvalidAmount);
    }
    Ok(result)
}

/// floor(units * N * 10^dk / (10^nd * 10^dc))
pub fn collateral_value(
    env: &Env,
    units: i128,
    price: &PriceData,
    nav_dec: u32,
    coll_dec: u32,
    cash_dec: u32,
) -> Result<i128, Error> {
    if units < 0 || price.price <= 0 {
        return Err(Error::PriceNotPositive);
    }
    if units == 0 {
        return Ok(0);
    }
    let num = mul(i(env, units), i(env, price.price))?;
    let num = mul(num, i(env, pow10(env, cash_dec)?))?;

    let den = mul(i(env, pow10(env, nav_dec)?), i(env, pow10(env, coll_dec)?))?;
    floor_div(env, num, den)
}

/// (interest, fee) in cash base units. `fee` is a share of `interest`.
pub fn accrual(
    env: &Env,
    principal: i128,
    rate_bps: u32,
    fee_bps: u32,
    elapsed: u64,
    min_accrual_secs: u64,
) -> Result<(i128, i128), Error> {
    if principal <= 0 {
        return Err(Error::InvalidAmount);
    }
    let effective = elapsed.max(min_accrual_secs);
    let rate_secs =
        i(env, rate_bps as i128).checked_mul(&i(env, effective as i128)).ok_or(Error::MathOverflow)?;
    let rate_secs = narrow(rate_secs)?;
    let interest = mul_div_floor(env, principal, rate_secs, BPS_DENOM * SECONDS_PER_YEAR_ACTUAL_360)?;
    let fee = mul_div_floor(env, interest, fee_bps as i128, BPS_DENOM)?;
    Ok((interest, fee))
}

pub fn required_value(env: &Env, debt: i128, maintenance_bps: u32) -> Result<i128, Error> {
    if debt <= 0 {
        return Err(Error::InvalidAmount);
    }
    mul_div_ceil(env, debt, BPS_DENOM + maintenance_bps as i128, BPS_DENOM)
}

pub fn ratio_bps(env: &Env, value: i128, debt: i128) -> Result<u32, Error> {
    if debt <= 0 || value < 0 {
        return Err(Error::InvalidAmount);
    }
    let ratio = mul_div_floor(env, value, 10_000, debt)?;
    Ok(ratio.min(u32::MAX as i128) as u32)
}

pub fn is_healthy(env: &Env, value: i128, debt: i128, maintenance_bps: u32) -> Result<bool, Error> {
    Ok(value >= required_value(env, debt, maintenance_bps)?)
}

/// ceil(debt * 10^nd * 10^dc / (N * 10^dk)) — uncapped collateral units needed
/// to cover `debt` at `price`.
pub fn units_for_debt(
    env: &Env,
    debt: i128,
    price: &PriceData,
    nav_dec: u32,
    coll_dec: u32,
    cash_dec: u32,
) -> Result<i128, Error> {
    if debt <= 0 || price.price <= 0 {
        return Err(Error::InvalidAmount);
    }
    let num = mul(i(env, debt), i(env, pow10(env, nav_dec)?))?;
    let num = mul(num, i(env, pow10(env, coll_dec)?))?;
    let den = mul(i(env, price.price), i(env, pow10(env, cash_dec)?))?;
    ceil_div(env, num, den)
}

/// Two-step top-up (docs/02 §5.6). Never collapse into one ceiling.
pub fn top_up_needed(
    env: &Env,
    debt: i128,
    maintenance_bps: u32,
    collateral_units: i128,
    price: &PriceData,
    nav_dec: u32,
    coll_dec: u32,
    cash_dec: u32,
) -> Result<i128, Error> {
    let required = required_value(env, debt, maintenance_bps)?;
    let required_units = units_for_debt(env, required, price, nav_dec, coll_dec, cash_dec)?;
    Ok(required_units.saturating_sub(collateral_units).max(0))
}

/// (lender_units, borrower_excess) for a default close-out (docs/02 §5.7).
pub fn default_split(
    env: &Env,
    collateral_units: i128,
    debt: i128,
    price: &PriceData,
    nav_dec: u32,
    coll_dec: u32,
    cash_dec: u32,
) -> Result<(i128, i128), Error> {
    let needed = units_for_debt(env, debt, price, nav_dec, coll_dec, cash_dec)?;
    let lender = needed.min(collateral_units);
    let excess = collateral_units.saturating_sub(lender);
    Ok((lender, excess))
}

/// Collateral-unit shortfall when the lender is capped at holdings.
pub fn shortfall_units(
    env: &Env,
    collateral_units: i128,
    debt: i128,
    price: &PriceData,
    nav_dec: u32,
    coll_dec: u32,
    cash_dec: u32,
) -> Result<i128, Error> {
    let needed = units_for_debt(env, debt, price, nav_dec, coll_dec, cash_dec)?;
    Ok(needed.saturating_sub(collateral_units).max(0))
}
