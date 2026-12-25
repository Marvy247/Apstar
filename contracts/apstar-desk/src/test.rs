#![allow(unused_must_use)]

extern crate std;

use soroban_sdk::testutils::{Address as _, IssuerFlags, Ledger};
use soroban_sdk::{token, Address, Env, Symbol};

use apstar_oracle::{ApstarOracle, ApstarOracleClient, Asset as OracleAsset};
use mock_collateral::{MockCollateral, MockCollateralClient};

use crate::math;
use crate::{
    ApstarDesk, ApstarDeskClient, Asset, DeskParams, Error, OfferStatus, TradeStatus,
};

const NOW: u64 = 1_700_000_000;
const DAY: u64 = 86_400;
const P: i128 = 1_000_000_000_000; // 100,000.0000000 TUSDC
const NAV_PAR: i128 = 100_000_000_000_000;

struct Fixture {
    env: Env,
    desk: Address,
    oracle: Address,
    cash: Address,
    collateral: Address,
    admin: Address,
    lender: Address,
    borrower: Address,
    fee_recipient: Address,
}

fn params() -> DeskParams {
    DeskParams {
        max_nav_age_secs: 129_600,
        grace_secs: 60,
        margin_deadline_secs: 3_600,
        hold_timeout_secs: 2_592_000,
        min_accrual_secs: DAY,
        min_principal: 100_000_000,
    }
}

fn tibill(env: &Env) -> OracleAsset {
    OracleAsset::Other(Symbol::new(env, "TBILL"))
}

fn desk_asset(env: &Env) -> Asset {
    Asset::Other(Symbol::new(env, "TBILL"))
}

impl Fixture {
    fn desk(&self) -> ApstarDeskClient<'_> {
        ApstarDeskClient::new(&self.env, &self.desk)
    }

    fn oracle(&self) -> ApstarOracleClient<'_> {
        ApstarOracleClient::new(&self.env, &self.oracle)
    }

    fn cash_sac(&self) -> token::StellarAssetClient<'_> {
        token::StellarAssetClient::new(&self.env, &self.cash)
    }

    fn coll_sac(&self) -> token::StellarAssetClient<'_> {
        token::StellarAssetClient::new(&self.env, &self.collateral)
    }

    fn cash_tok(&self) -> token::TokenClient<'_> {
        token::TokenClient::new(&self.env, &self.cash)
    }

    fn coll_tok(&self) -> token::TokenClient<'_> {
        token::TokenClient::new(&self.env, &self.collateral)
    }

    fn set_nav(&self, price: i128, ts: u64) {
        self.oracle().set_price(&self.admin, &tibill(&self.env), &price, &ts);
    }

    fn post(&self, principal: i128, min_fill: i128, rate: u32, haircut: u32, term: u64, expiry: u64) -> u64 {
        self.desk()
            .post_offer(
                &self.lender,
                &self.cash,
                &self.collateral,
                &principal,
                &min_fill,
                &rate,
                &haircut,
                &term,
                &expiry,
            )
            .unwrap()
    }

    fn open_default(&self) -> (u64, u64) {
        let offer = self.post(P, 0, 525, 200, 7 * DAY, NOW + DAY);
        let trade = self.desk().open(&self.borrower, &offer, &P).unwrap();
        (offer, trade)
    }

    fn advance(&self, secs: u64) {
        let now = self.env.ledger().timestamp();
        self.env.ledger().set_timestamp(now + secs);
    }
}

fn setup() -> Fixture {
    let env = Env::default();
    env.mock_all_auths();
    env.ledger().set_timestamp(NOW);

    let admin = Address::generate(&env);
    let issuer = Address::generate(&env);
    let lender = Address::generate(&env);
    let borrower = Address::generate(&env);
    let fee_recipient = Address::generate(&env);

    let cash_asset = env.register_stellar_asset_contract_v2(issuer.clone());
    let collateral_asset = env.register_stellar_asset_contract_v2(issuer.clone());
    // Deauthorization (`set_authorized(false)`) is only allowed when the asset
    // issuer has AUTH_REVOCABLE set; tests exercise that path.
    cash_asset.issuer().set_flag(IssuerFlags::RevocableFlag);
    collateral_asset.issuer().set_flag(IssuerFlags::RevocableFlag);
    let cash = cash_asset.address();
    let collateral = collateral_asset.address();

    let oracle = env.register(ApstarOracle, (admin.clone(), 14u32, 300u32, 0u32, 288u32));
    let oracle_client = ApstarOracleClient::new(&env, &oracle);
    oracle_client.register_asset(&admin, &tibill(&env));
    oracle_client.set_price(&admin, &tibill(&env), &NAV_PAR, &NOW);

    let desk = env.register(ApstarDesk, (admin.clone(), 1_000u32, fee_recipient.clone(), params()));
    let desk_client = ApstarDeskClient::new(&env, &desk);
    desk_client.set_cash_token(&admin, &cash, &true);
    desk_client.set_collateral(
        &admin,
        &collateral,
        &oracle,
        &desk_asset(&env),
        &100u32,
        &1_000u32,
        &0u64,
        &true,
    );

    let cash_sac = token::StellarAssetClient::new(&env, &cash);
    cash_sac.mint(&lender, &10_000_000_000_000);
    cash_sac.mint(&borrower, &10_000_000_000_000);
    cash_sac.mint(&fee_recipient, &100_000_000_000);

    let coll_sac = token::StellarAssetClient::new(&env, &collateral);
    coll_sac.mint(&lender, &100_000_000_000);
    coll_sac.mint(&borrower, &6_000_000_000_000);
    coll_sac.mint(&fee_recipient, &100_000_000_000);

    for party in [&lender, &borrower, &fee_recipient, &desk] {
        coll_sac.set_authorized(party, &true);
    }

    Fixture { env, desk, oracle, cash, collateral, admin, lender, borrower, fee_recipient }
}

// ---------------------------------------------------------------------------
// Setup and admin
// ---------------------------------------------------------------------------

#[test]
fn constructor_stores_config() {
    let f = setup();
    let cfg = f.desk().get_config();
    assert_eq!(cfg.admin, f.admin);
    assert_eq!(cfg.fee_bps, 1_000);
    assert_eq!(cfg.fee_recipient, f.fee_recipient);
    assert_eq!(cfg.params.grace_secs, 60);
    assert_eq!(f.desk().version(), 1);
    assert_eq!(f.desk().next_ids().next_offer_id, 1);
    assert_eq!(f.desk().next_ids().next_trade_id, 1);
    assert!(!f.desk().is_paused());
}

#[test]
#[should_panic]
fn constructor_rejects_fee_too_high() {
    let env = Env::default();
    let admin = Address::generate(&env);
    let fee = Address::generate(&env);
    env.register(ApstarDesk, (admin, 5_001u32, fee, params()));
}

#[test]
#[should_panic]
fn constructor_rejects_bad_params() {
    let env = Env::default();
    let admin = Address::generate(&env);
    let fee = Address::generate(&env);
    let mut bad = params();
    bad.max_nav_age_secs = 59;
    env.register(ApstarDesk, (admin, 1_000u32, fee, bad));
}

#[test]
fn set_cash_reads_decimals() {
    let f = setup();
    let cfg = f.desk().get_cash_config(&f.cash).unwrap();
    assert_eq!(cfg.decimals, 7);
    assert!(cfg.enabled);
}

#[test]
fn set_collateral_reads_decimals_and_oracle() {
    let f = setup();
    let cfg = f.desk().get_collateral_config(&f.collateral).unwrap();
    assert_eq!(cfg.decimals, 7);
    assert_eq!(cfg.nav_decimals, 14);
    assert_eq!(cfg.maintenance_bps, 100);
    assert_eq!(cfg.max_haircut_bps, 1_000);
    assert_eq!(cfg.oracle, f.oracle);
}

#[test]
fn admin_functions_require_admin() {
    let f = setup();
    let stranger = Address::generate(&f.env);
    let res = f.desk().try_set_paused(&stranger, &true);
    assert_eq!(res, Err(Ok(Error::Unauthorized)));
    assert!(!f.desk().is_paused());
}

// ---------------------------------------------------------------------------
// Offers
// ---------------------------------------------------------------------------

#[test]
fn post_offer_escrows_cash() {
    let f = setup();
    let before = f.cash_tok().balance(&f.lender);
    let offer_id = f.post(P, 0, 525, 200, 7 * DAY, NOW + DAY);

    assert_eq!(offer_id, 1);
    assert_eq!(f.cash_tok().balance(&f.lender), before - P);
    assert_eq!(f.cash_tok().balance(&f.desk), P);
    assert_eq!(f.desk().reconcile(&f.cash).escrowed, P);
    assert!(f.desk().reconcile(&f.cash).balance >= f.desk().reconcile(&f.cash).escrowed);

    let offer = f.desk().get_offer(&offer_id).unwrap();
    assert_eq!(offer.status, OfferStatus::Open);
    assert_eq!(offer.principal_remaining, P);
}

#[test]
fn post_offer_rejects_invalid_inputs() {
    let f = setup();
    let unknown = Address::generate(&f.env);

    assert_eq!(
        f.desk().try_post_offer(&f.lender, &unknown, &f.collateral, &P, &0i128, &525u32, &200u32, &DAY, &(NOW + DAY)),
        Err(Ok(Error::CashNotEligible))
    );
    // Register the cash token as collateral too, so the SameToken guard is reachable.
    f.desk().set_collateral(
        &f.admin,
        &f.cash,
        &f.oracle,
        &desk_asset(&f.env),
        &100u32,
        &1_000u32,
        &0u64,
        &true,
    );
    assert_eq!(
        f.desk().try_post_offer(&f.lender, &f.cash, &f.cash, &P, &0i128, &525u32, &200u32, &DAY, &(NOW + DAY)),
        Err(Ok(Error::SameToken))
    );
    assert_eq!(
        f.desk().try_post_offer(&f.lender, &f.cash, &f.collateral, &P, &0i128, &525u32, &1_001u32, &DAY, &(NOW + DAY)),
        Err(Ok(Error::HaircutTooHigh))
    );
    assert_eq!(
        f.desk().try_post_offer(&f.lender, &f.cash, &f.collateral, &P, &0i128, &525u32, &200u32, &59u64, &(NOW + DAY)),
        Err(Ok(Error::TermOutOfBounds))
    );
    assert_eq!(
        f.desk().try_post_offer(&f.lender, &f.cash, &f.collateral, &P, &0i128, &525u32, &200u32, &DAY, &NOW),
        Err(Ok(Error::ExpiryInPast))
    );
}

#[test]
fn post_below_min_principal_rejected() {
    let f = setup();
    assert_eq!(
        f.desk().try_post_offer(&f.lender, &f.cash, &f.collateral, &1i128, &0i128, &525u32, &200u32, &DAY, &(NOW + DAY)),
        Err(Ok(Error::InvalidAmount))
    );
}

#[test]
fn cancel_offer_refunds_remaining() {
    let f = setup();
    let offer_id = f.post(P, 0, 525, 200, 7 * DAY, NOW + DAY);
    let before = f.cash_tok().balance(&f.lender);

    f.desk().cancel_offer(&f.lender, &offer_id);

    assert_eq!(f.cash_tok().balance(&f.lender), before + P);
    assert_eq!(f.desk().reconcile(&f.cash).escrowed, 0);
    assert_eq!(f.desk().get_offer(&offer_id).unwrap().status, OfferStatus::Cancelled);
    assert_eq!(
        f.desk().try_cancel_offer(&f.lender, &offer_id),
        Err(Ok(Error::OfferClosed))
    );
}

// ---------------------------------------------------------------------------
// Open (atomic DvP)
// ---------------------------------------------------------------------------

#[test]
fn open_is_atomic_dvp_with_golden_collateral() {
    let f = setup();
    let offer_id = f.post(P, 0, 525, 200, 7 * DAY, NOW + DAY);

    let borrower_cash_before = f.cash_tok().balance(&f.borrower);
    let borrower_coll_before = f.coll_tok().balance(&f.borrower);

    let trade_id = f.desk().open(&f.borrower, &offer_id, &P).unwrap();
    let trade = f.desk().get_trade(&trade_id).unwrap();

    assert_eq!(trade.collateral_amount, 1_020_000_000_000);
    assert_eq!(trade.principal, P);
    assert_eq!(trade.lender, f.lender);
    assert_eq!(trade.borrower, f.borrower);
    assert_eq!(trade.nav_open, NAV_PAR);
    assert_eq!(trade.maturity_ts, NOW + 7 * DAY);
    assert_eq!(trade.status, TradeStatus::Open);

    assert_eq!(f.cash_tok().balance(&f.borrower), borrower_cash_before + P);
    assert_eq!(f.coll_tok().balance(&f.borrower), borrower_coll_before - 1_020_000_000_000);
    assert_eq!(f.coll_tok().balance(&f.desk), 1_020_000_000_000);
    assert_eq!(f.cash_tok().balance(&f.desk), 0);
    assert_eq!(f.desk().reconcile(&f.cash).escrowed, 0);
}

#[test]
fn open_enforces_min_fill_and_remaining() {
    let f = setup();
    let offer_id = f.post(P, 500_000_000_000, 525, 200, 7 * DAY, NOW + DAY);

    assert_eq!(
        f.desk().try_open(&f.borrower, &offer_id, &400_000_000_000),
        Err(Ok(Error::MinFillNotMet))
    );
    assert_eq!(
        f.desk().try_open(&f.borrower, &offer_id, &(P + 1)),
        Err(Ok(Error::InsufficientEscrow))
    );

    // A final fill equal to the remainder is always allowed, even below min_fill.
    f.desk().open(&f.borrower, &offer_id, &P);
    assert_eq!(f.desk().get_offer(&offer_id).unwrap().status, OfferStatus::Filled);
    assert_eq!(
        f.desk().try_open(&f.borrower, &offer_id, &P),
        Err(Ok(Error::OfferClosed))
    );
}

#[test]
fn open_rejects_stale_and_missing_nav() {
    let f = setup();
    let offer_id = f.post(P, 0, 525, 200, 30 * DAY, NOW + 10 * DAY);

    f.advance(129_601);
    assert_eq!(
        f.desk().try_open(&f.borrower, &offer_id, &P),
        Err(Ok(Error::StalePrice))
    );

    // Exactly at the age limit is accepted.
    let age_now = NOW + 129_601;
    f.set_nav(NAV_PAR, age_now - 129_600);
    // Resolution bucketing makes the stored point up to 299 s older; publish
    // twice so the latest bucket is inside the window.
    f.set_nav(NAV_PAR, age_now - 300);
    f.desk().open(&f.borrower, &offer_id, &P);
}

#[test]
fn open_rejects_unauthorized_borrower() {
    let f = setup();
    let offer_id = f.post(P, 0, 525, 200, 7 * DAY, NOW + DAY);
    f.coll_sac().set_authorized(&f.borrower, &false);

    assert_eq!(
        f.desk().try_open(&f.borrower, &offer_id, &P),
        Err(Ok(Error::CounterpartyNotAuthorized))
    );

    f.coll_sac().set_authorized(&f.borrower, &true);
    f.desk().open(&f.borrower, &offer_id, &P);
}

#[test]
fn open_rejects_unauthorized_desk() {
    let f = setup();
    let offer_id = f.post(P, 0, 525, 200, 7 * DAY, NOW + DAY);
    f.coll_sac().set_authorized(&f.desk, &false);
    assert_eq!(
        f.desk().try_open(&f.borrower, &offer_id, &P),
        Err(Ok(Error::CounterpartyNotAuthorized))
    );
}

// ---------------------------------------------------------------------------
// Accrual and close
// ---------------------------------------------------------------------------

#[test]
fn interest_matches_worked_example() {
    let f = setup();
    let (_, trade_id) = f.open_default();
    f.advance(DAY);

    let quote = f.desk().quote(&trade_id).unwrap();
    assert_eq!(quote.accrued_interest, 145_833_333);
    assert_eq!(quote.fee, 14_583_333);
    assert_eq!(quote.debt, 1_000_145_833_333);
    assert_eq!(quote.collateral_value, 1_020_000_000_000);
    // Ratio is measured against debt (principal + one day of accrued interest).
    assert_eq!(quote.ratio_bps, 10_198);
    assert_eq!(quote.top_up_needed, 0);
    assert!(quote.can_close);
    assert!(!quote.can_margin_call);
}

#[test]
fn close_pays_principal_interest_and_fee() {
    let f = setup();
    let (_, trade_id) = f.open_default();
    f.advance(DAY);

    let borrower_cash = f.cash_tok().balance(&f.borrower);
    let lender_cash = f.cash_tok().balance(&f.lender);
    let fee_cash = f.cash_tok().balance(&f.fee_recipient);
    let borrower_coll = f.coll_tok().balance(&f.borrower);

    f.desk().close(&f.borrower, &trade_id);

    let trade = f.desk().get_trade(&trade_id).unwrap();
    assert_eq!(trade.status, TradeStatus::Closed);
    assert_eq!(trade.interest_paid, 145_833_333);
    assert_eq!(trade.fee_paid, 14_583_333);
    assert_eq!(trade.holds.len(), 0);

    assert_eq!(f.cash_tok().balance(&f.borrower), borrower_cash - 1_000_145_833_333);
    assert_eq!(f.cash_tok().balance(&f.lender), lender_cash + P + 131_250_000);
    assert_eq!(f.cash_tok().balance(&f.fee_recipient), fee_cash + 14_583_333);
    assert_eq!(f.coll_tok().balance(&f.borrower), borrower_coll + 1_020_000_000_000);
    assert_eq!(f.coll_tok().balance(&f.desk), 0);

    assert_eq!(
        f.desk().try_close(&f.borrower, &trade_id),
        Err(Ok(Error::TradeNotOpen))
    );
}

#[test]
fn close_before_min_accrual_pays_one_day() {
    let f = setup();
    let (_, trade_id) = f.open_default();
    f.advance(10);

    f.desk().close(&f.borrower, &trade_id);
    assert_eq!(f.desk().get_trade(&trade_id).unwrap().interest_paid, 145_833_333);
}

#[test]
fn close_with_deauthorized_borrower_creates_a_hold() {
    let f = setup();
    let (_, trade_id) = f.open_default();
    f.advance(DAY);
    f.coll_sac().set_authorized(&f.borrower, &false);

    f.desk().close(&f.borrower, &trade_id);

    let trade = f.desk().get_trade(&trade_id).unwrap();
    assert_eq!(trade.status, TradeStatus::Closed);
    assert_eq!(trade.holds.len(), 1);
    assert_eq!(trade.holds.get(0).unwrap().beneficiary, f.borrower);
    assert_eq!(trade.holds.get(0).unwrap().amount, 1_020_000_000_000);
    assert_eq!(f.coll_tok().balance(&f.desk), 1_020_000_000_000);

    // Not yet releasable: recipient still unauthorized, timeout not elapsed.
    assert_eq!(
        f.desk().try_release_hold(&trade_id, &0u32),
        Err(Ok(Error::HoldNotReady))
    );

    f.coll_sac().set_authorized(&f.borrower, &true);
    f.desk().release_hold(&trade_id, &0u32);
    let trade = f.desk().get_trade(&trade_id).unwrap();
    assert_eq!(trade.holds.len(), 0);
    assert_eq!(f.coll_tok().balance(&f.borrower), 6_000_000_000_000);
}

#[test]
fn release_hold_after_timeout_uses_fallback() {
    let f = setup();
    let (_, trade_id) = f.open_default();

    // Default with the lender deauthorized but the borrower still authorised:
    // the lender's share is held for the lender with the borrower as fallback.
    f.advance(7 * DAY);
    f.set_nav(97_000_000_000_000, NOW + 7 * DAY - 600);
    f.coll_sac().set_authorized(&f.lender, &false);
    f.advance(60);
    f.desk().claim_default(&f.lender, &trade_id);

    let held = f.desk().get_trade(&trade_id).unwrap().holds.get(0).unwrap();
    assert_eq!(held.beneficiary, f.lender);
    assert_eq!(held.fallback, f.borrower);

    let borrower_before = f.coll_tok().balance(&f.borrower);
    f.advance(2_592_000);
    f.desk().release_hold(&trade_id, &0u32);

    assert_eq!(f.coll_tok().balance(&f.borrower), borrower_before + 1_020_000_000_000);
    assert_eq!(f.desk().get_trade(&trade_id).unwrap().holds.len(), 0);
}

// ---------------------------------------------------------------------------
// Margin, top-up and roll
// ---------------------------------------------------------------------------

#[test]
fn margin_call_then_top_up_matches_worked_example() {
    let f = setup();
    let (_, trade_id) = f.open_default();
    f.advance(DAY);
    f.set_nav(97_000_000_000_000, NOW + DAY - 600);

    let quote = f.desk().quote(&trade_id).unwrap();
    assert_eq!(quote.ratio_bps, 9_892);
    assert!(quote.can_margin_call);
    assert_eq!(quote.top_up_needed, 21_388_960_482);

    f.desk().margin_call(&f.lender, &trade_id);
    let trade = f.desk().get_trade(&trade_id).unwrap();
    assert_eq!(trade.status, TradeStatus::MarginCalled);
    assert_eq!(trade.margin_deadline_ts, NOW + DAY + 3_600);

    f.desk().top_up(&f.borrower, &trade_id, &21_388_960_482);
    let trade = f.desk().get_trade(&trade_id).unwrap();
    assert_eq!(trade.status, TradeStatus::Open);
    assert_eq!(trade.margin_deadline_ts, 0);
    assert_eq!(trade.collateral_amount, 1_041_388_960_482);

    let quote = f.desk().quote(&trade_id).unwrap();
    assert_eq!(quote.ratio_bps, 10_100);
    assert!(quote.can_roll);
}

#[test]
fn margin_call_rejects_healthy_and_double_calls() {
    let f = setup();
    let (_, trade_id) = f.open_default();

    assert_eq!(
        f.desk().try_margin_call(&f.lender, &trade_id),
        Err(Ok(Error::MarginHealthy))
    );

    f.advance(DAY);
    f.set_nav(97_000_000_000_000, NOW + DAY - 600);
    f.desk().margin_call(&f.lender, &trade_id);
    assert_eq!(
        f.desk().try_margin_call(&f.lender, &trade_id),
        Err(Ok(Error::MarginCallActive))
    );
}

#[test]
fn top_up_zero_reverts() {
    let f = setup();
    let (_, trade_id) = f.open_default();
    f.advance(DAY);
    f.set_nav(97_000_000_000_000, NOW + DAY - 600);
    f.desk().margin_call(&f.lender, &trade_id);

    assert_eq!(
        f.desk().try_top_up(&f.borrower, &trade_id, &0i128),
        Err(Ok(Error::InvalidAmount))
    );
}

#[test]
fn roll_settles_interest_and_resets_clock() {
    let f = setup();
    let (_, trade_id) = f.open_default();
    f.advance(DAY);

    let lender_cash = f.cash_tok().balance(&f.lender);
    let fee_cash = f.cash_tok().balance(&f.fee_recipient);

    f.desk().roll(&f.borrower, &f.lender, &trade_id, &600u32, &60u64);

    let trade = f.desk().get_trade(&trade_id).unwrap();
    assert_eq!(trade.rate_bps, 600);
    assert_eq!(trade.status, TradeStatus::Open);
    assert_eq!(trade.last_accrual_ts, NOW + DAY);
    assert_eq!(trade.maturity_ts, NOW + DAY + 60);
    assert_eq!(trade.interest_paid, 145_833_333);
    assert_eq!(trade.fee_paid, 14_583_333);

    assert_eq!(f.cash_tok().balance(&f.lender), lender_cash + 131_250_000);
    assert_eq!(f.cash_tok().balance(&f.fee_recipient), fee_cash + 14_583_333);
}

#[test]
fn roll_rejects_unhealthy_collateral() {
    let f = setup();
    let (_, trade_id) = f.open_default();
    f.advance(DAY);
    f.set_nav(97_000_000_000_000, NOW + DAY - 600);

    assert_eq!(
        f.desk().try_roll(&f.borrower, &f.lender, &trade_id, &600u32, &60u64),
        Err(Ok(Error::MarginUnhealthy))
    );
}

// ---------------------------------------------------------------------------
// Default
// ---------------------------------------------------------------------------

#[test]
fn claim_default_splits_collateral_at_nav() {
    let f = setup();
    let (_, trade_id) = f.open_default();

    f.advance(7 * DAY);
    f.set_nav(97_000_000_000_000, NOW + 7 * DAY - 600);

    assert_eq!(
        f.desk().try_claim_default(&f.lender, &trade_id),
        Err(Ok(Error::GraceNotElapsed))
    );

    f.advance(60);
    let lender_before = f.coll_tok().balance(&f.lender);
    let borrower_before = f.coll_tok().balance(&f.borrower);
    f.desk().claim_default(&f.lender, &trade_id);

    let trade = f.desk().get_trade(&trade_id).unwrap();
    assert_eq!(trade.status, TradeStatus::Defaulted);
    assert_eq!(trade.holds.len(), 0);

    let lender_gain = f.coll_tok().balance(&f.lender) - lender_before;
    let borrower_gain = f.coll_tok().balance(&f.borrower) - borrower_before;
    assert_eq!(lender_gain + borrower_gain, 1_020_000_000_000);
    // Without a top-up the 3% NAV drop wipes out the 2% haircut: the lender is
    // capped at holdings and the excess is zero (a shortfall is recorded).
    assert_eq!(lender_gain, 1_020_000_000_000);
    assert_eq!(borrower_gain, 0);

    assert_eq!(
        f.desk().try_claim_default(&f.lender, &trade_id),
        Err(Ok(Error::TradeNotOpen))
    );
}

#[test]
fn claim_before_maturity_reverts() {
    let f = setup();
    let (_, trade_id) = f.open_default();
    f.advance(DAY);
    assert_eq!(
        f.desk().try_claim_default(&f.lender, &trade_id),
        Err(Ok(Error::NotMature))
    );
}

#[test]
fn two_holds_on_default_release_independently() {
    let f = setup();
    let (_, trade_id) = f.open_default();

    // Restore the ratio first so the close-out has both a lender share and a
    // borrower excess (docs/02 §5.9).
    f.advance(DAY);
    f.set_nav(97_000_000_000_000, NOW + DAY - 600);
    f.desk().margin_call(&f.lender, &trade_id);
    f.desk().top_up(&f.borrower, &trade_id, &21_388_960_482);

    f.advance(6 * DAY);
    f.set_nav(97_000_000_000_000, NOW + 7 * DAY - 600);
    f.coll_sac().set_authorized(&f.lender, &false);
    f.coll_sac().set_authorized(&f.borrower, &false);

    f.advance(60);
    f.desk().claim_default(&f.lender, &trade_id);

    let trade = f.desk().get_trade(&trade_id).unwrap();
    assert_eq!(trade.holds.len(), 2);
    assert_eq!(trade.holds.get(0).unwrap().beneficiary, f.lender);
    assert_eq!(trade.holds.get(1).unwrap().beneficiary, f.borrower);

    f.coll_sac().set_authorized(&f.lender, &true);
    f.desk().release_hold(&trade_id, &0u32);
    assert_eq!(f.desk().get_trade(&trade_id).unwrap().holds.len(), 1);

    f.coll_sac().set_authorized(&f.borrower, &true);
    f.desk().release_hold(&trade_id, &0u32);
    assert_eq!(f.desk().get_trade(&trade_id).unwrap().holds.len(), 0);
}

// ---------------------------------------------------------------------------
// Pause, views and lists
// ---------------------------------------------------------------------------

#[test]
fn pause_blocks_new_risk_but_not_repayment() {
    let f = setup();
    let (_, trade_id) = f.open_default();
    f.desk().set_paused(&f.admin, &true);

    assert_eq!(
        f.desk().try_post_offer(&f.lender, &f.cash, &f.collateral, &P, &0i128, &525u32, &200u32, &DAY, &(NOW + DAY)),
        Err(Ok(Error::Paused))
    );
    assert_eq!(
        f.desk().try_roll(&f.borrower, &f.lender, &trade_id, &600u32, &60u64),
        Err(Ok(Error::Paused))
    );

    f.desk().close(&f.borrower, &trade_id);
    assert_eq!(f.desk().get_trade(&trade_id).unwrap().status, TradeStatus::Closed);
}

#[test]
fn quote_flags_stale_nav_and_blocks_margin_calls() {
    let f = setup();
    let (_, trade_id) = f.open_default();
    f.advance(129_601);

    let quote = f.desk().quote(&trade_id).unwrap();
    assert!(quote.nav_stale);
    assert!(!quote.can_margin_call);
    assert!(!quote.can_roll);
    assert!(quote.can_close);
}

#[test]
fn lists_are_bounded_and_reconcile_matches_escrow() {
    let f = setup();
    let a = f.post(P, 0, 525, 200, 7 * DAY, NOW + DAY);
    let b = f.post(500_000_000_000, 0, 530, 200, 3 * DAY, NOW + DAY);

    let ids = f.desk().list_offer_ids(&1u64, &1_000u32);
    assert_eq!(ids.len(), 2);
    assert_eq!(ids.get(0).unwrap(), a);
    assert_eq!(ids.get(1).unwrap(), b);

    f.desk().open(&f.borrower, &a, &P);
    let trades = f.desk().list_trade_ids(&1u64, &1_000u32);
    assert_eq!(trades.len(), 1);

    let rec = f.desk().reconcile(&f.cash);
    assert_eq!(rec.escrowed, 500_000_000_000);
    assert_eq!(rec.balance, 500_000_000_000);
}

#[test]
fn stats_reflect_open_positions() {
    let f = setup();
    let offer_id = f.post(P, 0, 525, 200, 7 * DAY, NOW + DAY);
    f.desk().open(&f.borrower, &offer_id, &P);

    let stats = f.desk().stats();
    assert_eq!(stats.offers_total, 1);
    assert_eq!(stats.offers_open, 0);
    assert_eq!(stats.trades_total, 1);
    assert_eq!(stats.trades_open, 1);
    assert_eq!(stats.principal_open, P);
    assert_eq!(stats.collateral_open, 1_020_000_000_000);
    assert_eq!(stats.fee_bps, 1_000);
    assert!(!stats.paused);
}

#[test]
fn trade_ttl_outlives_maturity_and_hold_timeout() {
    let f = setup();
    let (_, trade_id) = f.open_default();

    f.env.ledger().set_timestamp(NOW + 40 * DAY);
    f.env.ledger().set_sequence_number(((40 * DAY) / 5) as u32);

    assert!(f.desk().get_trade(&trade_id).is_some());
}

#[test]
fn non_sac_collateral_is_treated_as_unrestricted() {
    let f = setup();

    // A second, deliberately non-SAC collateral token.
    let mock_admin = Address::generate(&f.env);
    let mock = f.env.register(MockCollateral, (mock_admin.clone(), 7u32));
    let mock_client = MockCollateralClient::new(&f.env, &mock);
    mock_client.mint(&f.borrower, &1_000_000_000_000);

    // Register it with the desk and give it a price.
    let mock_asset = OracleAsset::Other(Symbol::new(&f.env, "MOCK"));
    f.oracle().register_asset(&f.admin, &mock_asset);
    f.set_nav(NAV_PAR, NOW);
    f.oracle().set_price(&f.admin, &mock_asset, &NAV_PAR, &NOW);

    f.desk().set_collateral(
        &f.admin,
        &mock,
        &f.oracle,
        &Asset::Other(Symbol::new(&f.env, "MOCK")),
        &100u32,
        &1_000u32,
        &0u64,
        &true,
    );

    let offer = f.desk().post_offer(
        &f.lender,
        &f.cash,
        &mock,
        &100_000_000_000i128,
        &0i128,
        &525u32,
        &200u32,
        &DAY,
        &(NOW + DAY),
    );
    let trade_id = f.desk().open(&f.borrower, &offer, &100_000_000_000i128).unwrap();
    let trade = f.desk().get_trade(&trade_id).unwrap();
    assert_eq!(trade.collateral_amount, 102_000_000_000);
    assert_eq!(trade.status, TradeStatus::Open);

    // Spot-check the math helper used by the quote against the golden numbers.
    let (interest, fee) = math::accrual(&f.env, P, 525, 1_000, DAY, DAY).unwrap();
    assert_eq!((interest, fee), (145_833_333, 14_583_333));
}

#[test]
fn open_without_a_published_nav_reverts_no_price() {
    let f = setup();

    // Register a collateral whose oracle asset has no price at all.
    let mock_admin = Address::generate(&f.env);
    let mock = f.env.register(MockCollateral, (mock_admin, 7u32));
    f.desk().set_collateral(
        &f.admin,
        &mock,
        &f.oracle,
        &Asset::Other(Symbol::new(&f.env, "MOCK")),
        &100u32,
        &1_000u32,
        &0u64,
        &true,
    );

    let offer = f
        .desk()
        .post_offer(
            &f.lender,
            &f.cash,
            &mock,
            &P,
            &0i128,
            &525u32,
            &200u32,
            &DAY,
            &(NOW + DAY),
        )
        .unwrap();

    assert_eq!(f.desk().try_open(&f.borrower, &offer, &P), Err(Ok(Error::NoPrice)));
}

#[test]
fn partial_top_up_keeps_the_margin_call_and_deadline() {
    let f = setup();
    let (_, trade_id) = f.open_default();
    f.advance(DAY);
    f.set_nav(97_000_000_000_000, NOW + DAY - 600);
    f.desk().margin_call(&f.lender, &trade_id);

    let deadline = f.desk().get_trade(&trade_id).unwrap().margin_deadline_ts;
    f.desk().top_up(&f.borrower, &trade_id, &1_000_000_000i128);

    let trade = f.desk().get_trade(&trade_id).unwrap();
    assert_eq!(trade.status, TradeStatus::MarginCalled);
    assert_eq!(trade.margin_deadline_ts, deadline);
    assert_eq!(trade.collateral_amount, 1_021_000_000_000);
}

#[test]
fn sequence_preserves_escrow_and_collateral_conservation() {
    let f = setup();
    let collateral_total = || {
        f.coll_tok().balance(&f.borrower)
            + f.coll_tok().balance(&f.desk)
            + f.coll_tok().balance(&f.lender)
            + f.coll_tok().balance(&f.fee_recipient)
    };
    let total_before = collateral_total();

    let offer_id = f.post(P, 0, 525, 200, 7 * DAY, NOW + DAY);
    let rec = f.desk().reconcile(&f.cash);
    assert_eq!(rec.balance, rec.escrowed);

    let trade_id = f.desk().open(&f.borrower, &offer_id, &P).unwrap();
    let rec = f.desk().reconcile(&f.cash);
    assert_eq!(rec.balance, rec.escrowed);
    assert_eq!(collateral_total(), total_before);

    f.advance(DAY);
    f.desk().close(&f.borrower, &trade_id);
    let rec = f.desk().reconcile(&f.cash);
    assert_eq!(rec.balance, rec.escrowed);
    assert_eq!(collateral_total(), total_before);
}
