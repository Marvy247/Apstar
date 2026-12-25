#![no_std]
#![allow(clippy::too_many_arguments)]

use soroban_sdk::{contract, contractimpl, token, Address, BytesN, Env, Vec};

mod admin;
mod compliance;
mod errors;
mod math;
mod offer;
mod oracle;
mod storage;
mod trade;
mod types;

#[cfg(test)]
mod test;

pub use errors::Error;
pub use types::*;

use types::{
    Config, DeskParams, Ids, Reconcile, Stats, CONTRACT_VERSION, MAX_LIST_LIMIT, MAX_STATS_SCAN,
};

/// Apstar term repo desk.
///
/// Entrypoints are thin: validation and state changes live in the modules so
/// the business rules are unit-testable and the ABI stays readable.
#[contract]
pub struct ApstarDesk;

#[contractimpl]
impl ApstarDesk {
    // ---------------------------------------------------------------------
    // Lifecycle and admin
    // ---------------------------------------------------------------------

    pub fn __constructor(env: Env, admin: Address, fee_bps: u32, fee_recipient: Address, params: DeskParams) {
        admin::constructor(&env, admin, fee_bps, fee_recipient, params);
    }

    pub fn version(_env: Env) -> u32 {
        CONTRACT_VERSION
    }

    pub fn get_config(env: Env) -> Config {
        storage::config(&env)
    }

    pub fn is_paused(env: Env) -> bool {
        storage::is_paused(&env)
    }

    pub fn set_cash_token(env: Env, admin: Address, token: Address, enabled: bool) -> Result<(), Error> {
        admin::set_cash_token(&env, admin, token, enabled)
    }

    pub fn set_collateral(
        env: Env,
        admin: Address,
        token: Address,
        oracle: Address,
        asset: Asset,
        maintenance_bps: u32,
        max_haircut_bps: u32,
        max_nav_age_secs: u64,
        enabled: bool,
    ) -> Result<(), Error> {
        admin::set_collateral(
            &env,
            admin,
            token,
            oracle,
            asset,
            maintenance_bps,
            max_haircut_bps,
            max_nav_age_secs,
            enabled,
        )
    }

    pub fn set_fee(env: Env, admin: Address, fee_bps: u32, fee_recipient: Address) -> Result<(), Error> {
        admin::set_fee(&env, admin, fee_bps, fee_recipient)
    }

    pub fn set_params(env: Env, admin: Address, params: DeskParams) -> Result<(), Error> {
        admin::set_params(&env, admin, params)
    }

    pub fn set_paused(env: Env, admin: Address, paused: bool) -> Result<(), Error> {
        admin::set_paused(&env, admin, paused)
    }

    pub fn upgrade(env: Env, admin: Address, new_wasm_hash: BytesN<32>) -> Result<(), Error> {
        admin::upgrade(&env, admin, new_wasm_hash)
    }

    // ---------------------------------------------------------------------
    // Offers
    // ---------------------------------------------------------------------

    pub fn post_offer(
        env: Env,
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
        offer::post(
            &env,
            maker,
            cash_token,
            collateral_token,
            principal_max,
            min_fill,
            rate_bps,
            haircut_bps,
            term_secs,
            expiry_ts,
        )
    }

    pub fn cancel_offer(env: Env, maker: Address, offer_id: u64) -> Result<(), Error> {
        offer::cancel(&env, maker, offer_id)
    }

    // ---------------------------------------------------------------------
    // Trades
    // ---------------------------------------------------------------------

    pub fn open(env: Env, borrower: Address, offer_id: u64, principal: i128) -> Result<u64, Error> {
        trade::open(&env, borrower, offer_id, principal)
    }

    pub fn close(env: Env, borrower: Address, trade_id: u64) -> Result<(), Error> {
        trade::close(&env, borrower, trade_id)
    }

    pub fn margin_call(env: Env, lender: Address, trade_id: u64) -> Result<(), Error> {
        trade::margin_call(&env, lender, trade_id)
    }

    pub fn top_up(env: Env, borrower: Address, trade_id: u64, amount: i128) -> Result<(), Error> {
        trade::top_up(&env, borrower, trade_id, amount)
    }

    pub fn roll(
        env: Env,
        borrower: Address,
        lender: Address,
        trade_id: u64,
        new_rate_bps: u32,
        new_term_secs: u64,
    ) -> Result<(), Error> {
        trade::roll(&env, borrower, lender, trade_id, new_rate_bps, new_term_secs)
    }

    pub fn claim_default(env: Env, lender: Address, trade_id: u64) -> Result<(), Error> {
        trade::claim_default(&env, lender, trade_id)
    }

    pub fn release_hold(env: Env, trade_id: u64, index: u32) -> Result<(), Error> {
        trade::release_hold(&env, trade_id, index)
    }

    // ---------------------------------------------------------------------
    // Views
    // ---------------------------------------------------------------------

    pub fn quote(env: Env, trade_id: u64) -> Option<Quote> {
        trade::quote(&env, trade_id)
    }

    pub fn get_offer(env: Env, offer_id: u64) -> Option<Offer> {
        storage::offer(&env, offer_id)
    }

    pub fn get_trade(env: Env, trade_id: u64) -> Option<Trade> {
        storage::trade(&env, trade_id)
    }

    pub fn get_cash_config(env: Env, token: Address) -> Option<CashConfig> {
        storage::cash(&env, &token)
    }

    pub fn get_collateral_config(env: Env, token: Address) -> Option<CollateralConfig> {
        storage::collateral(&env, &token)
    }

    pub fn list_offer_ids(env: Env, from_id: u64, limit: u32) -> Vec<u64> {
        let limit = limit.min(MAX_LIST_LIMIT);
        let next = storage::next_offer_id(&env);
        let mut out = Vec::new(&env);
        let mut id = from_id.max(1);
        while id < next && out.len() < limit {
            if storage::offer(&env, id).is_some() {
                out.push_back(id);
            }
            id += 1;
        }
        out
    }

    pub fn list_trade_ids(env: Env, from_id: u64, limit: u32) -> Vec<u64> {
        let limit = limit.min(MAX_LIST_LIMIT);
        let next = storage::next_trade_id(&env);
        let mut out = Vec::new(&env);
        let mut id = from_id.max(1);
        while id < next && out.len() < limit {
            if storage::trade(&env, id).is_some() {
                out.push_back(id);
            }
            id += 1;
        }
        out
    }

    pub fn stats(env: Env) -> Stats {
        let config = storage::config(&env);
        let next_offer = storage::next_offer_id(&env);
        let next_trade = storage::next_trade_id(&env);

        let mut offers_open: u64 = 0;
        let mut id = next_offer.saturating_sub(MAX_STATS_SCAN).max(1);
        while id < next_offer {
            if let Some(offer) = storage::offer(&env, id) {
                if offer.status == OfferStatus::Open {
                    offers_open += 1;
                }
            }
            id += 1;
        }

        let mut trades_open: u64 = 0;
        let mut principal_open: i128 = 0;
        let mut collateral_open: i128 = 0;
        let mut id = next_trade.saturating_sub(MAX_STATS_SCAN).max(1);
        while id < next_trade {
            if let Some(trade) = storage::trade(&env, id) {
                if matches!(trade.status, TradeStatus::Open | TradeStatus::MarginCalled) {
                    trades_open += 1;
                    principal_open = principal_open.saturating_add(trade.principal);
                    collateral_open = collateral_open.saturating_add(trade.collateral_amount);
                }
            }
            id += 1;
        }

        Stats {
            offers_total: next_offer.saturating_sub(1),
            offers_open,
            trades_total: next_trade.saturating_sub(1),
            trades_open,
            principal_open,
            collateral_open,
            escrowed_total: storage::escrow_total(&env),
            fee_bps: config.fee_bps,
            paused: storage::is_paused(&env),
        }
    }

    pub fn reconcile(env: Env, cash_token: Address) -> Reconcile {
        let desk = env.current_contract_address();
        let balance = token::TokenClient::new(&env, &cash_token).balance(&desk);
        Reconcile { balance, escrowed: storage::escrowed(&env, &cash_token) }
    }

    pub fn next_ids(env: Env) -> Ids {
        Ids { next_offer_id: storage::next_offer_id(&env), next_trade_id: storage::next_trade_id(&env) }
    }
}
