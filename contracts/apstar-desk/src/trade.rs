use soroban_sdk::{token, Address, Env, Vec};

use crate::admin::{require_not_paused, topics};
use crate::compliance;
use crate::errors::Error;
use crate::math;
use crate::oracle;
use crate::storage;
use crate::types::{
    CollateralConfig, Hold, HoldReason, HoldReleased, MarginCalled, Quote, Trade, TradeClosed,
    TradeDefaulted, TradeOpened, TradeRolled, TradeStatus, CollateralTopped, MAX_AMOUNT,
    MAX_RATE_BPS, MAX_TERM_SECS, MIN_TERM_SECS,
};

// ---------------------------------------------------------------------------
// Open: atomic delivery-versus-payment
// ---------------------------------------------------------------------------

pub fn open(env: &Env, borrower: Address, offer_id: u64, principal: i128) -> Result<u64, Error> {
    require_not_paused(env)?;
    borrower.require_auth();

    let now = env.ledger().timestamp();
    let config = storage::config(env);
    let mut offer = storage::offer(env, offer_id).ok_or(Error::OfferNotFound)?;
    if offer.status != crate::types::OfferStatus::Open {
        return Err(Error::OfferClosed);
    }
    if now >= offer.expiry_ts {
        return Err(Error::OfferExpired);
    }
    if principal <= 0 || principal > MAX_AMOUNT {
        return Err(Error::InvalidAmount);
    }
    let is_final_fill = principal == offer.principal_remaining;
    if principal < offer.min_fill && !is_final_fill {
        return Err(Error::MinFillNotMet);
    }
    if principal > offer.principal_remaining {
        return Err(Error::InsufficientEscrow);
    }

    let cash = storage::cash(env, &offer.cash_token).ok_or(Error::CashNotEligible)?;
    if !cash.enabled {
        return Err(Error::CashNotEligible);
    }
    let collateral =
        storage::collateral(env, &offer.collateral_token).ok_or(Error::CollateralNotEligible)?;
    if !collateral.enabled {
        return Err(Error::CollateralNotEligible);
    }
    if cash.token == collateral.token {
        return Err(Error::SameToken);
    }
    if offer.haircut_bps > collateral.max_haircut_bps {
        return Err(Error::HaircutTooHigh);
    }

    let price = oracle::fresh_price(env, &collateral, now, config.params.max_nav_age_secs)?;
    let collateral_amount = math::collateral_required(env, 
        principal,
        offer.haircut_bps,
        &price,
        collateral.nav_decimals,
        collateral.decimals,
        cash.decimals,
    )?;

    let desk = env.current_contract_address();
    compliance::require_authorized(env, &collateral.token, &borrower)?;
    compliance::require_authorized(env, &collateral.token, &offer.maker)?;
    compliance::require_authorized(env, &collateral.token, &desk)?;

    let trade_id = storage::bump_trade_id(env);
    offer.principal_remaining -= principal;
    if offer.principal_remaining == 0 {
        offer.status = crate::types::OfferStatus::Filled;
    }
    storage::set_offer(env, &offer);

    let trade = Trade {
        id: trade_id,
        offer_id,
        lender: offer.maker.clone(),
        borrower: borrower.clone(),
        cash_token: offer.cash_token.clone(),
        collateral_token: offer.collateral_token.clone(),
        principal,
        collateral_amount,
        rate_bps: offer.rate_bps,
        haircut_bps: offer.haircut_bps,
        nav_open: price.price,
        nav_decimals: collateral.nav_decimals,
        cash_decimals: cash.decimals,
        collateral_decimals: collateral.decimals,
        maintenance_bps: collateral.maintenance_bps,
        open_ts: now,
        last_accrual_ts: now,
        maturity_ts: now.checked_add(offer.term_secs).ok_or(Error::Overflow)?,
        status: TradeStatus::Open,
        margin_deadline_ts: 0,
        interest_paid: 0,
        fee_paid: 0,
        holds: Vec::new(env),
        closed_ts: 0,
    };
    storage::set_trade(env, &trade, &config.params);
    storage::escrow_sub(env, &offer.cash_token, principal)?;
    storage::bump_instance(env);

    // Collateral in first, cash out second; the host makes the pair atomic.
    token::TokenClient::new(env, &trade.collateral_token).transfer(&borrower, &desk, &collateral_amount);
    token::TokenClient::new(env, &trade.cash_token).transfer(&desk, &borrower, &principal);

    env.events().publish(
        topics(env, "trade_opened"),
        TradeOpened {
            trade_id,
            offer_id,
            lender: trade.lender.clone(),
            borrower,
            principal,
            collateral_amount,
            nav: price.price,
            rate_bps: trade.rate_bps,
            haircut_bps: trade.haircut_bps,
            maturity_ts: trade.maturity_ts,
        },
    );
    Ok(trade_id)
}

// ---------------------------------------------------------------------------
// Close (repay)
// ---------------------------------------------------------------------------

pub fn close(env: &Env, borrower: Address, trade_id: u64) -> Result<(), Error> {
    borrower.require_auth();
    let config = storage::config(env);
    let mut trade = load_trade(env, trade_id)?;
    if trade.borrower != borrower {
        return Err(Error::Unauthorized);
    }
    if !matches!(trade.status, TradeStatus::Open | TradeStatus::MarginCalled) {
        return Err(Error::TradeNotOpen);
    }

    let now = env.ledger().timestamp();
    let (interest, fee) = math::accrual(env, 
        trade.principal,
        trade.rate_bps,
        config.fee_bps,
        now.saturating_sub(trade.last_accrual_ts),
        config.params.min_accrual_secs,
    )?;
    let debt = trade.principal.checked_add(interest).ok_or(Error::Overflow)?;

    // CEI: decide the delivery, persist the terminal state, then move value.
    let mut holds = trade.holds.clone();
    let deliver_collateral = compliance::is_authorized(env, &trade.collateral_token, &borrower);
    if !deliver_collateral {
        holds.push_back(new_hold(
            &borrower,
            &borrower,
            trade.collateral_amount,
            now,
            config.params.hold_timeout_secs,
        ));
    }

    trade.status = TradeStatus::Closed;
    trade.closed_ts = now;
    trade.interest_paid = trade.interest_paid.checked_add(interest).ok_or(Error::Overflow)?;
    trade.fee_paid = trade.fee_paid.checked_add(fee).ok_or(Error::Overflow)?;
    trade.holds = holds;
    storage::set_trade(env, &trade, &config.params);
    storage::bump_instance(env);

    if deliver_collateral {
        token::TokenClient::new(env, &trade.collateral_token).transfer(
            &env.current_contract_address(),
            &borrower,
            &trade.collateral_amount,
        );
    }

    token::TokenClient::new(env, &trade.cash_token).transfer(&borrower, &env.current_contract_address(), &debt);
    let lender_share = debt.checked_sub(fee).ok_or(Error::Overflow)?;
    token::TokenClient::new(env, &trade.cash_token).transfer(
        &env.current_contract_address(),
        &trade.lender,
        &lender_share,
    );
    if fee > 0 {
        token::TokenClient::new(env, &trade.cash_token).transfer(
            &env.current_contract_address(),
            &config.fee_recipient,
            &fee,
        );
    }

    let nav = current_nav(env, &trade.collateral_token);
    env.events().publish(
        topics(env, "trade_closed"),
        TradeClosed { trade_id, principal: trade.principal, interest, fee, nav, holds: trade.holds.len() },
    );
    Ok(())
}

// ---------------------------------------------------------------------------
// Margin
// ---------------------------------------------------------------------------

pub fn margin_call(env: &Env, lender: Address, trade_id: u64) -> Result<(), Error> {
    lender.require_auth();
    let config = storage::config(env);
    let mut trade = load_trade(env, trade_id)?;
    if trade.lender != lender {
        return Err(Error::Unauthorized);
    }
    match trade.status {
        TradeStatus::Open => {}
        TradeStatus::MarginCalled => return Err(Error::MarginCallActive),
        _ => return Err(Error::TradeNotOpen),
    }

    let collateral = load_collateral(env, &trade.collateral_token)?;
    let now = env.ledger().timestamp();
    let price = oracle::fresh_price(env, &collateral, now, config.params.max_nav_age_secs)?;
    let (interest, _) = math::accrual(env, 
        trade.principal,
        trade.rate_bps,
        config.fee_bps,
        now.saturating_sub(trade.last_accrual_ts),
        config.params.min_accrual_secs,
    )?;
    let debt = trade.principal.checked_add(interest).ok_or(Error::Overflow)?;
    let value = math::collateral_value(env, 
        trade.collateral_amount,
        &price,
        trade.nav_decimals,
        trade.collateral_decimals,
        trade.cash_decimals,
    )?;
    let required = math::required_value(env, debt, trade.maintenance_bps)?;
    if value >= required {
        return Err(Error::MarginHealthy);
    }
    let ratio = math::ratio_bps(env, value, debt)?;

    trade.status = TradeStatus::MarginCalled;
    trade.margin_deadline_ts = now
        .checked_add(config.params.margin_deadline_secs)
        .ok_or(Error::Overflow)?;
    storage::set_trade(env, &trade, &config.params);
    storage::bump_instance(env);

    env.events().publish(
        topics(env, "margin_called"),
        MarginCalled { trade_id, nav: price.price, ratio_bps: ratio, deadline_ts: trade.margin_deadline_ts },
    );
    Ok(())
}

pub fn top_up(env: &Env, borrower: Address, trade_id: u64, amount: i128) -> Result<(), Error> {
    borrower.require_auth();
    let config = storage::config(env);
    let mut trade = load_trade(env, trade_id)?;
    if trade.borrower != borrower {
        return Err(Error::Unauthorized);
    }
    if trade.status != TradeStatus::MarginCalled {
        return Err(Error::TradeNotOpen);
    }
    if amount <= 0 || amount > MAX_AMOUNT {
        return Err(Error::InvalidAmount);
    }

    let collateral = load_collateral(env, &trade.collateral_token)?;
    let now = env.ledger().timestamp();
    let price = oracle::fresh_price(env, &collateral, now, config.params.max_nav_age_secs)?;

    let new_collateral = trade.collateral_amount.checked_add(amount).ok_or(Error::Overflow)?;
    trade.collateral_amount = new_collateral;

    let (interest, _) = math::accrual(env, 
        trade.principal,
        trade.rate_bps,
        config.fee_bps,
        now.saturating_sub(trade.last_accrual_ts),
        config.params.min_accrual_secs,
    )?;
    let debt = trade.principal.checked_add(interest).ok_or(Error::Overflow)?;
    let value = math::collateral_value(env, 
        trade.collateral_amount,
        &price,
        trade.nav_decimals,
        trade.collateral_decimals,
        trade.cash_decimals,
    )?;
    let ratio = math::ratio_bps(env, value, debt)?;
    if math::is_healthy(env, value, debt, trade.maintenance_bps)? {
        trade.status = TradeStatus::Open;
        trade.margin_deadline_ts = 0;
    }

    storage::set_trade(env, &trade, &config.params);
    storage::bump_instance(env);

    token::TokenClient::new(env, &trade.collateral_token).transfer(
        &borrower,
        &env.current_contract_address(),
        &amount,
    );

    env.events().publish(
        topics(env, "collateral_topped"),
        CollateralTopped { trade_id, amount, collateral_amount: trade.collateral_amount, ratio_bps: ratio },
    );
    Ok(())
}

// ---------------------------------------------------------------------------
// Roll (both signatures)
// ---------------------------------------------------------------------------

pub fn roll(
    env: &Env,
    borrower: Address,
    lender: Address,
    trade_id: u64,
    new_rate_bps: u32,
    new_term_secs: u64,
) -> Result<(), Error> {
    borrower.require_auth();
    lender.require_auth();
    require_not_paused(env)?;

    let config = storage::config(env);
    let mut trade = load_trade(env, trade_id)?;
    if trade.borrower != borrower || trade.lender != lender {
        return Err(Error::Unauthorized);
    }
    if !matches!(trade.status, TradeStatus::Open | TradeStatus::MarginCalled) {
        return Err(Error::TradeNotOpen);
    }
    if new_rate_bps > MAX_RATE_BPS {
        return Err(Error::InvalidParam);
    }
    if new_term_secs < MIN_TERM_SECS || new_term_secs > MAX_TERM_SECS {
        return Err(Error::TermOutOfBounds);
    }

    let now = env.ledger().timestamp();
    let (interest, fee) = math::accrual(env, 
        trade.principal,
        trade.rate_bps,
        config.fee_bps,
        now.saturating_sub(trade.last_accrual_ts),
        config.params.min_accrual_secs,
    )?;
    let debt = trade.principal.checked_add(interest).ok_or(Error::Overflow)?;

    let collateral = load_collateral(env, &trade.collateral_token)?;
    let price = oracle::fresh_price(env, &collateral, now, config.params.max_nav_age_secs)?;
    let value = math::collateral_value(env, 
        trade.collateral_amount,
        &price,
        trade.nav_decimals,
        trade.collateral_decimals,
        trade.cash_decimals,
    )?;
    if !math::is_healthy(env, value, debt, trade.maintenance_bps)? {
        return Err(Error::MarginUnhealthy);
    }

    if interest > 0 {
        token::TokenClient::new(env, &trade.cash_token).transfer(
            &borrower,
            &env.current_contract_address(),
            &interest,
        );
        let lender_share = interest.checked_sub(fee).ok_or(Error::Overflow)?;
        if lender_share > 0 {
            token::TokenClient::new(env, &trade.cash_token).transfer(
                &env.current_contract_address(),
                &trade.lender,
                &lender_share,
            );
        }
        if fee > 0 {
            token::TokenClient::new(env, &trade.cash_token).transfer(
                &env.current_contract_address(),
                &config.fee_recipient,
                &fee,
            );
        }
    }

    let old_rate = trade.rate_bps;
    trade.rate_bps = new_rate_bps;
    trade.last_accrual_ts = now;
    trade.maturity_ts = now.checked_add(new_term_secs).ok_or(Error::Overflow)?;
    trade.status = TradeStatus::Open;
    trade.margin_deadline_ts = 0;
    trade.interest_paid = trade.interest_paid.checked_add(interest).ok_or(Error::Overflow)?;
    trade.fee_paid = trade.fee_paid.checked_add(fee).ok_or(Error::Overflow)?;
    storage::set_trade(env, &trade, &config.params);
    storage::bump_instance(env);

    env.events().publish(
        topics(env, "trade_rolled"),
        TradeRolled {
            trade_id,
            old_rate_bps: old_rate,
            new_rate_bps,
            interest_paid: interest,
            fee_paid: fee,
            maturity_ts: trade.maturity_ts,
        },
    );
    Ok(())
}

// ---------------------------------------------------------------------------
// Default close-out
// ---------------------------------------------------------------------------

pub fn claim_default(env: &Env, lender: Address, trade_id: u64) -> Result<(), Error> {
    lender.require_auth();
    let config = storage::config(env);
    let mut trade = load_trade(env, trade_id)?;
    if trade.lender != lender {
        return Err(Error::Unauthorized);
    }

    let now = env.ledger().timestamp();
    match trade.status {
        TradeStatus::Open => {
            if now < trade.maturity_ts {
                return Err(Error::NotMature);
            }
            let grace_end = trade.maturity_ts.saturating_add(config.params.grace_secs);
            if now < grace_end {
                return Err(Error::GraceNotElapsed);
            }
        }
        TradeStatus::MarginCalled => {
            if now < trade.margin_deadline_ts {
                return Err(Error::MarginDeadlineNotPassed);
            }
        }
        _ => return Err(Error::TradeNotOpen),
    }

    let collateral = load_collateral(env, &trade.collateral_token)?;
    let price = oracle::fresh_price(env, &collateral, now, config.params.max_nav_age_secs)?;
    let (interest, _) = math::accrual(env, 
        trade.principal,
        trade.rate_bps,
        config.fee_bps,
        now.saturating_sub(trade.last_accrual_ts),
        config.params.min_accrual_secs,
    )?;
    let debt = trade.principal.checked_add(interest).ok_or(Error::Overflow)?;
    let (lender_units, excess) = math::default_split(env, 
        trade.collateral_amount,
        debt,
        &price,
        trade.nav_decimals,
        trade.collateral_decimals,
        trade.cash_decimals,
    )?;
    let shortfall = math::shortfall_units(env, 
        trade.collateral_amount,
        debt,
        &price,
        trade.nav_decimals,
        trade.collateral_decimals,
        trade.cash_decimals,
    )?;

    // CEI: decide deliveries, persist the terminal state, then move value.
    let mut holds = trade.holds.clone();
    let desk = env.current_contract_address();
    let lender_authorized = lender_units > 0
        && compliance::is_authorized(env, &trade.collateral_token, &trade.lender);
    if lender_units > 0 && !lender_authorized {
        holds.push_back(new_hold(
            &trade.lender,
            &trade.borrower,
            lender_units,
            now,
            config.params.hold_timeout_secs,
        ));
    }
    let borrower_authorized = excess > 0
        && compliance::is_authorized(env, &trade.collateral_token, &trade.borrower);
    if excess > 0 && !borrower_authorized {
        holds.push_back(new_hold(
            &trade.borrower,
            &trade.borrower,
            excess,
            now,
            config.params.hold_timeout_secs,
        ));
    }

    trade.status = TradeStatus::Defaulted;
    trade.closed_ts = now;
    trade.interest_paid = trade.interest_paid.checked_add(interest).ok_or(Error::Overflow)?;
    trade.holds = holds;
    storage::set_trade(env, &trade, &config.params);
    storage::bump_instance(env);

    if lender_authorized {
        token::TokenClient::new(env, &trade.collateral_token).transfer(&desk, &trade.lender, &lender_units);
    }
    if borrower_authorized {
        token::TokenClient::new(env, &trade.collateral_token).transfer(&desk, &trade.borrower, &excess);
    }

    env.events().publish(
        topics(env, "trade_defaulted"),
        TradeDefaulted {
            trade_id,
            nav: price.price,
            debt,
            lender_collateral: lender_units,
            borrower_excess: excess,
            shortfall,
            holds: trade.holds.len(),
        },
    );
    Ok(())
}

// ---------------------------------------------------------------------------
// Permissionless hold release
// ---------------------------------------------------------------------------

pub fn release_hold(env: &Env, trade_id: u64, index: u32) -> Result<(), Error> {
    let config = storage::config(env);
    let mut trade = load_trade(env, trade_id)?;
    let hold = trade.holds.get(index).ok_or(Error::NoHold)?.clone();
    let now = env.ledger().timestamp();

    let (recipient, fallback_used) =
        if compliance::is_authorized(env, &trade.collateral_token, &hold.beneficiary) {
            (hold.beneficiary.clone(), false)
        } else if now >= hold.since.saturating_add(hold.timeout_secs) {
            (hold.fallback.clone(), true)
        } else {
            return Err(Error::HoldNotReady);
        };

    let _ = trade.holds.remove(index);
    storage::set_trade(env, &trade, &config.params);
    storage::bump_instance(env);

    token::TokenClient::new(env, &trade.collateral_token).transfer(
        &env.current_contract_address(),
        &recipient,
        &hold.amount,
    );

    env.events().publish(
        topics(env, "hold_released"),
        HoldReleased { trade_id, index, beneficiary: recipient, amount: hold.amount, fallback_used },
    );
    Ok(())
}

// ---------------------------------------------------------------------------
// Views
// ---------------------------------------------------------------------------

pub fn quote(env: &Env, trade_id: u64) -> Option<Quote> {
    let trade = storage::trade(env, trade_id)?;
    let config = storage::config(env);
    let now = env.ledger().timestamp();

    let (interest, fee) = math::accrual(env, 
        trade.principal,
        trade.rate_bps,
        config.fee_bps,
        now.saturating_sub(trade.last_accrual_ts),
        config.params.min_accrual_secs,
    )
    .unwrap_or((0, 0));
    let debt = trade.principal.saturating_add(interest);

    let mut nav = 0i128;
    let mut nav_ts = 0u64;
    let mut nav_age = 0u64;
    let mut nav_stale = true;
    let mut value = 0i128;
    let mut ratio = 0u32;
    let mut top_up = 0i128;

    if let Some(collateral) = storage::collateral(env, &trade.collateral_token) {
        if let Ok(price) = oracle::last_price(env, &collateral) {
            nav = price.price;
            nav_ts = price.timestamp;
            nav_age = now.saturating_sub(price.timestamp);
            let limit = oracle::max_age(&collateral, config.params.max_nav_age_secs);
            nav_stale = price.timestamp > now || nav_age > limit;
            value = math::collateral_value(env, 
                trade.collateral_amount,
                &price,
                trade.nav_decimals,
                trade.collateral_decimals,
                trade.cash_decimals,
            )
            .unwrap_or(0);
            ratio = math::ratio_bps(env, value, debt).unwrap_or(0);
            top_up = math::top_up_needed(env, 
                debt,
                trade.maintenance_bps,
                trade.collateral_amount,
                &price,
                trade.nav_decimals,
                trade.collateral_decimals,
                trade.cash_decimals,
            )
            .unwrap_or(0);
        }
    }

    let required = math::required_value(env, debt, trade.maintenance_bps).unwrap_or(0);
    let healthy = !nav_stale && value >= required;
    let active = matches!(trade.status, TradeStatus::Open | TradeStatus::MarginCalled);

    let can_claim_default = match trade.status {
        TradeStatus::Open => now >= trade.maturity_ts.saturating_add(config.params.grace_secs),
        TradeStatus::MarginCalled => now >= trade.margin_deadline_ts,
        _ => false,
    };

    Some(Quote {
        trade_id,
        status: trade.status,
        principal: trade.principal,
        accrued_interest: interest,
        fee,
        debt,
        collateral_amount: trade.collateral_amount,
        nav,
        nav_ts,
        nav_age_secs: nav_age,
        nav_stale,
        nav_decimals: trade.nav_decimals,
        collateral_value: value,
        ratio_bps: ratio,
        required_value: required,
        top_up_needed: top_up,
        maturity_ts: trade.maturity_ts,
        seconds_to_maturity: trade.maturity_ts.saturating_sub(now),
        margin_deadline_ts: trade.margin_deadline_ts,
        can_close: active,
        can_margin_call: trade.status == TradeStatus::Open && !nav_stale && value < required,
        can_top_up: trade.status == TradeStatus::MarginCalled,
        can_claim_default,
        can_roll: active && !nav_stale && healthy,
        holds: trade.holds,
    })
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

fn load_trade(env: &Env, trade_id: u64) -> Result<Trade, Error> {
    storage::trade(env, trade_id).ok_or(Error::NotFound)
}

fn load_collateral(env: &Env, token: &Address) -> Result<CollateralConfig, Error> {
    storage::collateral(env, token).ok_or(Error::CollateralNotEligible)
}

fn new_hold(beneficiary: &Address, fallback: &Address, amount: i128, now: u64, timeout: u64) -> Hold {
    Hold {
        beneficiary: beneficiary.clone(),
        fallback: fallback.clone(),
        amount,
        since: now,
        timeout_secs: timeout,
        reason: HoldReason::DeliveryUnauthorized,
    }
}

fn current_nav(env: &Env, token: &Address) -> i128 {
    storage::collateral(env, token)
        .and_then(|cfg| oracle::last_price(env, &cfg).ok())
        .map(|price| price.price)
        .unwrap_or(0)
}
