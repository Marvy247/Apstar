use soroban_sdk::{token, Address, Env};

use crate::admin::{require_not_paused, topics};
use crate::errors::Error;
use crate::storage;
use crate::types::{
    Offer, OfferCancelled, OfferPosted, OfferStatus, MAX_AMOUNT, MAX_RATE_BPS, MAX_TERM_SECS,
    MIN_TERM_SECS,
};

/// Escrow lender cash and publish an offer. State is written before the token
/// transfer; the host reverts both if the transfer fails, so there is never an
/// inconsistent escrow entry.
pub fn post(
    env: &Env,
    maker: Address,
    cash_token: Address,
    collateral_token: Address,
    principal_max: i128,
    min_fill: i128,
    rate_bps: u32,
    haircut_bps: u32,
    term_secs: u64,
    expiry_ts: u64,
) -> Result<u64, Error> {
    maker.require_auth();
    require_not_paused(env)?;

    let cash = storage::cash(env, &cash_token).ok_or(Error::CashNotEligible)?;
    if !cash.enabled {
        return Err(Error::CashNotEligible);
    }
    let collateral = storage::collateral(env, &collateral_token).ok_or(Error::CollateralNotEligible)?;
    if !collateral.enabled {
        return Err(Error::CollateralNotEligible);
    }
    if cash_token == collateral_token {
        return Err(Error::SameToken);
    }

    let config = storage::config(env);
    if principal_max < config.params.min_principal || principal_max > MAX_AMOUNT {
        return Err(Error::InvalidAmount);
    }
    if min_fill < 0 || min_fill > principal_max {
        return Err(Error::InvalidParam);
    }
    if rate_bps > MAX_RATE_BPS {
        return Err(Error::InvalidParam);
    }
    if haircut_bps > collateral.max_haircut_bps {
        return Err(Error::HaircutTooHigh);
    }
    if haircut_bps < collateral.maintenance_bps {
        return Err(Error::InvalidParam);
    }
    if term_secs < MIN_TERM_SECS || term_secs > MAX_TERM_SECS {
        return Err(Error::TermOutOfBounds);
    }

    let now = env.ledger().timestamp();
    if expiry_ts <= now {
        return Err(Error::ExpiryInPast);
    }

    let id = storage::bump_offer_id(env);
    let offer = Offer {
        id,
        maker: maker.clone(),
        cash_token: cash_token.clone(),
        collateral_token: collateral_token.clone(),
        principal_max,
        principal_remaining: principal_max,
        min_fill,
        rate_bps,
        haircut_bps,
        term_secs,
        expiry_ts,
        posted_ts: now,
        status: OfferStatus::Open,
    };
    storage::set_offer(env, &offer);
    storage::escrow_add(env, &cash_token, principal_max)?;
    storage::bump_instance(env);

    token::TokenClient::new(env, &cash_token).transfer(
        &maker,
        &env.current_contract_address(),
        &principal_max,
    );

    env.events().publish(
        topics(env, "offer_posted"),
        OfferPosted {
            offer_id: id,
            maker,
            cash_token,
            collateral_token,
            principal_max,
            min_fill,
            rate_bps,
            haircut_bps,
            term_secs,
            expiry_ts,
        },
    );
    Ok(id)
}

/// Refund the unfilled remainder. Allowed while paused and after expiry.
pub fn cancel(env: &Env, maker: Address, offer_id: u64) -> Result<(), Error> {
    maker.require_auth();
    let mut offer = storage::offer(env, offer_id).ok_or(Error::OfferNotFound)?;
    if offer.maker != maker {
        return Err(Error::Unauthorized);
    }
    if offer.status != OfferStatus::Open {
        return Err(Error::OfferClosed);
    }

    let refund = offer.principal_remaining;
    offer.principal_remaining = 0;
    offer.status = OfferStatus::Cancelled;
    storage::set_offer(env, &offer);
    storage::escrow_sub(env, &offer.cash_token, refund)?;
    storage::bump_instance(env);

    token::TokenClient::new(env, &offer.cash_token).transfer(
        &env.current_contract_address(),
        &maker,
        &refund,
    );

    env.events().publish(
        topics(env, "offer_cancelled"),
        OfferCancelled { offer_id, maker, refund },
    );
    Ok(())
}
