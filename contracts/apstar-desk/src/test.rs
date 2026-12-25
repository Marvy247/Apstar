#![allow(unused_must_use)]

extern crate std;

use soroban_sdk::testutils::{Address as _, IssuerFlags, Ledger};
use soroban_sdk::{token, Address, Env, Symbol};

use apstar_oracle::{ApstarOracle, ApstarOracleClient, Asset as OracleAsset};
use mock_collateral::{MockCollateral, MockCollateralClient};

use crate::math;
use crate::{ApstarDesk, ApstarDeskClient, Asset, DeskParams, Error, OfferStatus, PriceData, TradeStatus};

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
        self.desk().post_offer(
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
    }

    fn open_default(&self) -> (u64, u64) {
        let offer = self.post(P, 0, 525, 200, 7 * DAY, NOW + DAY);
        let trade = self.desk().open(&self.borrower, &offer, &P);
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
        f.desk().try_post_offer(
            &f.lender,
            &unknown,
            &f.collateral,
            &P,
            &0i128,
            &525u32,
            &200u32,
            &DAY,
            &(NOW + DAY)
        ),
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
        f.desk().try_post_offer(
            &f.lender,
            &f.cash,
            &f.cash,
            &P,
            &0i128,
            &525u32,
            &200u32,
            &DAY,
            &(NOW + DAY)
        ),
        Err(Ok(Error::SameToken))
    );
    assert_eq!(
        f.desk().try_post_offer(
            &f.lender,
            &f.cash,
            &f.collateral,
            &P,
            &0i128,
            &525u32,
            &1_001u32,
            &DAY,
            &(NOW + DAY)
        ),
        Err(Ok(Error::HaircutTooHigh))
    );
    assert_eq!(
        f.desk().try_post_offer(
            &f.lender,
            &f.cash,
            &f.collateral,
            &P,
            &0i128,
            &525u32,
            &200u32,
            &59u64,
            &(NOW + DAY)
        ),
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
        f.desk().try_post_offer(
            &f.lender,
            &f.cash,
            &f.collateral,
            &1i128,
            &0i128,
            &525u32,
            &200u32,
            &DAY,
            &(NOW + DAY)
        ),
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
    assert_eq!(f.desk().try_cancel_offer(&f.lender, &offer_id), Err(Ok(Error::OfferClosed)));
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

    let trade_id = f.desk().open(&f.borrower, &offer_id, &P);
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

    assert_eq!(f.desk().try_open(&f.borrower, &offer_id, &400_000_000_000), Err(Ok(Error::MinFillNotMet)));
    assert_eq!(f.desk().try_open(&f.borrower, &offer_id, &(P + 1)), Err(Ok(Error::InsufficientEscrow)));

    // A final fill equal to the remainder is always allowed, even below min_fill.
    f.desk().open(&f.borrower, &offer_id, &P);
    assert_eq!(f.desk().get_offer(&offer_id).unwrap().status, OfferStatus::Filled);
    assert_eq!(f.desk().try_open(&f.borrower, &offer_id, &P), Err(Ok(Error::OfferClosed)));
}

#[test]
fn open_rejects_stale_and_missing_nav() {
    let f = setup();
    let offer_id = f.post(P, 0, 525, 200, 30 * DAY, NOW + 10 * DAY);

    f.advance(129_601);
    assert_eq!(f.desk().try_open(&f.borrower, &offer_id, &P), Err(Ok(Error::StalePrice)));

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

    assert_eq!(f.desk().try_open(&f.borrower, &offer_id, &P), Err(Ok(Error::CounterpartyNotAuthorized)));

    f.coll_sac().set_authorized(&f.borrower, &true);
    f.desk().open(&f.borrower, &offer_id, &P);
}

#[test]
fn open_rejects_unauthorized_desk() {
    let f = setup();
    let offer_id = f.post(P, 0, 525, 200, 7 * DAY, NOW + DAY);
    f.coll_sac().set_authorized(&f.desk, &false);
    assert_eq!(f.desk().try_open(&f.borrower, &offer_id, &P), Err(Ok(Error::CounterpartyNotAuthorized)));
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

    assert_eq!(f.desk().try_close(&f.borrower, &trade_id), Err(Ok(Error::TradeNotOpen)));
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
    assert_eq!(f.desk().try_release_hold(&trade_id, &0u32), Err(Ok(Error::HoldNotReady)));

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

    assert_eq!(f.desk().try_margin_call(&f.lender, &trade_id), Err(Ok(Error::MarginHealthy)));

    f.advance(DAY);
    f.set_nav(97_000_000_000_000, NOW + DAY - 600);
    f.desk().margin_call(&f.lender, &trade_id);
    assert_eq!(f.desk().try_margin_call(&f.lender, &trade_id), Err(Ok(Error::MarginCallActive)));
}

#[test]
fn top_up_zero_reverts() {
    let f = setup();
    let (_, trade_id) = f.open_default();
    f.advance(DAY);
    f.set_nav(97_000_000_000_000, NOW + DAY - 600);
    f.desk().margin_call(&f.lender, &trade_id);

    assert_eq!(f.desk().try_top_up(&f.borrower, &trade_id, &0i128), Err(Ok(Error::InvalidAmount)));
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

    assert_eq!(f.desk().try_claim_default(&f.lender, &trade_id), Err(Ok(Error::GraceNotElapsed)));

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

    assert_eq!(f.desk().try_claim_default(&f.lender, &trade_id), Err(Ok(Error::TradeNotOpen)));
}

#[test]
fn claim_before_maturity_reverts() {
    let f = setup();
    let (_, trade_id) = f.open_default();
    f.advance(DAY);
    assert_eq!(f.desk().try_claim_default(&f.lender, &trade_id), Err(Ok(Error::NotMature)));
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
        f.desk().try_post_offer(
            &f.lender,
            &f.cash,
            &f.collateral,
            &P,
            &0i128,
            &525u32,
            &200u32,
            &DAY,
            &(NOW + DAY)
        ),
        Err(Ok(Error::Paused))
    );
    assert_eq!(f.desk().try_roll(&f.borrower, &f.lender, &trade_id, &600u32, &60u64), Err(Ok(Error::Paused)));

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
    let trade_id = f.desk().open(&f.borrower, &offer, &100_000_000_000i128);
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

    let offer =
        f.desk().post_offer(&f.lender, &f.cash, &mock, &P, &0i128, &525u32, &200u32, &DAY, &(NOW + DAY));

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

    let trade_id = f.desk().open(&f.borrower, &offer_id, &P);
    let rec = f.desk().reconcile(&f.cash);
    assert_eq!(rec.balance, rec.escrowed);
    assert_eq!(collateral_total(), total_before);

    f.advance(DAY);
    f.desk().close(&f.borrower, &trade_id);
    let rec = f.desk().reconcile(&f.cash);
    assert_eq!(rec.balance, rec.escrowed);
    assert_eq!(collateral_total(), total_before);
}

// ---------------------------------------------------------------------------
// Hardening: events, auth matrix, error coverage, invariants and scenario
// ---------------------------------------------------------------------------

use soroban_sdk::testutils::Events as _;
use soroban_sdk::xdr::{ContractEventBody, ScVal};
use std::string::String;

fn event_names(env: &Env, contract: &Address) -> std::vec::Vec<String> {
    let all = env.events().all();
    let filtered = all.filter_by_contract(contract);
    let mut names = std::vec::Vec::new();
    for event in filtered.events() {
        let ContractEventBody::V0(body) = &event.body;
        if let (Some(ScVal::Symbol(namespace)), Some(ScVal::Symbol(name))) =
            (body.topics.first(), body.topics.get(1))
        {
            names.push(std::format!("{}:{}", namespace.to_utf8_string_lossy(), name.to_utf8_string_lossy()));
        }
    }
    names
}

fn has_event(env: &Env, contract: &Address, name: &str) -> bool {
    event_names(env, contract).iter().any(|n| n == name)
}

fn signed_by(env: &Env, who: &Address) -> bool {
    env.auths().iter().any(|(addr, _)| addr == who)
}

#[test]
fn constructor_publishes_initialized_event() {
    let env = Env::default();
    let admin = Address::generate(&env);
    let fee = Address::generate(&env);
    let desk = env.register(ApstarDesk, (admin, 1_000u32, fee, params()));
    assert!(has_event(&env, &desk, "apstar:initialized"));
}

#[test]
fn admin_events_are_published() {
    let f = setup();

    f.desk().set_cash_token(&f.admin, &f.cash, &true);
    assert!(has_event(&f.env, &f.desk, "apstar:cash_set"));

    f.desk().set_collateral(
        &f.admin,
        &f.collateral,
        &f.oracle,
        &desk_asset(&f.env),
        &100u32,
        &1_000u32,
        &0u64,
        &true,
    );
    assert!(has_event(&f.env, &f.desk, "apstar:collateral_set"));

    f.desk().set_fee(&f.admin, &900u32, &f.fee_recipient);
    assert!(has_event(&f.env, &f.desk, "apstar:fee_set"));

    f.desk().set_params(&f.admin, &params());
    assert!(has_event(&f.env, &f.desk, "apstar:params_set"));

    f.desk().set_paused(&f.admin, &true);
    assert!(has_event(&f.env, &f.desk, "apstar:paused"));
}

#[test]
fn lifecycle_events_are_published() {
    let f = setup();

    let offer = f.post(P, 0, 525, 200, 7 * DAY, NOW + DAY);
    assert!(has_event(&f.env, &f.desk, "apstar:offer_posted"));

    let cancelled = f.post(200_000_000_000, 0, 525, 200, 7 * DAY, NOW + DAY);
    f.desk().cancel_offer(&f.lender, &cancelled);
    assert!(has_event(&f.env, &f.desk, "apstar:offer_cancelled"));

    let trade = f.desk().open(&f.borrower, &offer, &P);
    assert!(has_event(&f.env, &f.desk, "apstar:trade_opened"));

    f.advance(DAY);
    f.set_nav(97_000_000_000_000, NOW + DAY - 600);
    assert!(has_event(&f.env, &f.oracle, "oracle:price_set"));

    f.desk().margin_call(&f.lender, &trade);
    assert!(has_event(&f.env, &f.desk, "apstar:margin_called"));

    f.desk().top_up(&f.borrower, &trade, &21_388_960_482);
    assert!(has_event(&f.env, &f.desk, "apstar:collateral_topped"));

    f.desk().roll(&f.borrower, &f.lender, &trade, &600u32, &60u64);
    assert!(has_event(&f.env, &f.desk, "apstar:trade_rolled"));

    f.desk().close(&f.borrower, &trade);
    assert!(has_event(&f.env, &f.desk, "apstar:trade_closed"));
}

#[test]
fn default_and_hold_events_are_published() {
    let f = setup();
    let (_, trade) = f.open_default();

    f.advance(DAY);
    f.coll_sac().set_authorized(&f.borrower, &false);
    f.desk().close(&f.borrower, &trade);
    assert!(has_event(&f.env, &f.desk, "apstar:trade_closed"));

    f.coll_sac().set_authorized(&f.borrower, &true);
    f.desk().release_hold(&trade, &0u32);
    assert!(has_event(&f.env, &f.desk, "apstar:hold_released"));

    let now = f.env.ledger().timestamp();
    let offer = f.post(200_000_000_000, 0, 525, 200, 60, now + DAY);
    let trade2 = f.desk().open(&f.borrower, &offer, &200_000_000_000);
    f.advance(130);
    f.desk().claim_default(&f.lender, &trade2);
    assert!(has_event(&f.env, &f.desk, "apstar:trade_defaulted"));
}

#[test]
fn admin_auth_matrix() {
    let f = setup();

    f.desk().set_cash_token(&f.admin, &f.cash, &true);
    assert!(signed_by(&f.env, &f.admin));
    assert!(!signed_by(&f.env, &f.lender));

    f.desk().set_collateral(
        &f.admin,
        &f.collateral,
        &f.oracle,
        &desk_asset(&f.env),
        &100u32,
        &1_000u32,
        &0u64,
        &true,
    );
    assert!(signed_by(&f.env, &f.admin));

    f.desk().set_fee(&f.admin, &900u32, &f.fee_recipient);
    assert!(signed_by(&f.env, &f.admin));

    f.desk().set_params(&f.admin, &params());
    assert!(signed_by(&f.env, &f.admin));

    f.desk().set_paused(&f.admin, &false);
    assert!(signed_by(&f.env, &f.admin));

    let stranger = Address::generate(&f.env);
    assert_eq!(f.desk().try_set_paused(&stranger, &true), Err(Ok(Error::Unauthorized)));
}

#[test]
fn trade_auth_matrix() {
    let f = setup();

    let offer = f.post(P, 0, 525, 200, 7 * DAY, NOW + DAY);
    assert!(signed_by(&f.env, &f.lender));
    assert!(!signed_by(&f.env, &f.borrower));

    let trade = f.desk().open(&f.borrower, &offer, &P);
    assert!(signed_by(&f.env, &f.borrower));
    assert!(!signed_by(&f.env, &f.lender));

    let extra = f.post(200_000_000_000, 0, 525, 200, 7 * DAY, NOW + DAY);
    f.desk().cancel_offer(&f.lender, &extra);
    assert!(signed_by(&f.env, &f.lender));

    f.desk().roll(&f.borrower, &f.lender, &trade, &600u32, &60u64);
    assert!(signed_by(&f.env, &f.borrower));
    assert!(signed_by(&f.env, &f.lender));

    f.advance(DAY);
    f.set_nav(97_000_000_000_000, NOW + DAY - 600);
    f.desk().margin_call(&f.lender, &trade);
    assert!(signed_by(&f.env, &f.lender));

    f.desk().top_up(&f.borrower, &trade, &21_388_960_482);
    assert!(signed_by(&f.env, &f.borrower));

    f.desk().close(&f.borrower, &trade);
    assert!(signed_by(&f.env, &f.borrower));

    let offer2 = f.post(P, 0, 525, 200, 7 * DAY, NOW + 2 * DAY);
    let trade2 = f.desk().open(&f.borrower, &offer2, &P);
    f.set_nav(94_000_000_000_000, NOW + DAY - 600);
    f.desk().margin_call(&f.lender, &trade2);
    assert!(signed_by(&f.env, &f.lender));
    f.advance(3_600);
    f.desk().claim_default(&f.lender, &trade2);
    assert!(signed_by(&f.env, &f.lender));
}

#[test]
fn release_hold_requires_no_party_auth() {
    let f = setup();
    let (_, trade) = f.open_default();
    f.advance(DAY);
    f.coll_sac().set_authorized(&f.borrower, &false);
    f.desk().close(&f.borrower, &trade);
    f.coll_sac().set_authorized(&f.borrower, &true);
    f.desk().release_hold(&trade, &0u32);
    assert!(!signed_by(&f.env, &f.borrower));
    assert!(!signed_by(&f.env, &f.lender));
    assert!(!signed_by(&f.env, &f.admin));
}

#[test]
fn registry_and_offer_errors_are_typed() {
    let f = setup();
    let unknown = Address::generate(&f.env);

    assert_eq!(f.desk().try_set_fee(&f.admin, &5_001u32, &f.fee_recipient), Err(Ok(Error::FeeTooHigh)));
    assert_eq!(
        f.desk().try_set_collateral(
            &f.admin,
            &f.collateral,
            &f.oracle,
            &desk_asset(&f.env),
            &1_001u32,
            &1_000u32,
            &0u64,
            &true
        ),
        Err(Ok(Error::InvalidParam))
    );
    let mut bad = params();
    bad.grace_secs = 31 * DAY;
    assert_eq!(f.desk().try_set_params(&f.admin, &bad), Err(Ok(Error::InvalidParam)));

    assert_eq!(
        f.desk().try_post_offer(
            &f.lender,
            &f.cash,
            &unknown,
            &P,
            &0i128,
            &525u32,
            &200u32,
            &DAY,
            &(NOW + DAY)
        ),
        Err(Ok(Error::CollateralNotEligible))
    );
    assert_eq!(f.desk().try_cancel_offer(&f.lender, &99u64), Err(Ok(Error::OfferNotFound)));
    assert_eq!(f.desk().try_open(&f.borrower, &99u64, &P), Err(Ok(Error::OfferNotFound)));
    assert_eq!(f.desk().try_close(&f.borrower, &99u64), Err(Ok(Error::NotFound)));
    assert_eq!(f.desk().try_margin_call(&f.lender, &99u64), Err(Ok(Error::NotFound)));
    assert!(f.desk().quote(&99u64).is_none());
}

#[test]
fn expired_offer_margin_deadline_and_no_hold_errors_are_typed() {
    let f = setup();

    let expiring = f.post(P, 0, 525, 200, 7 * DAY, NOW + DAY);
    let (_, trade) = f.open_default();
    assert_eq!(f.desk().try_release_hold(&trade, &0u32), Err(Ok(Error::NoHold)));

    f.advance(DAY);
    assert_eq!(f.desk().try_open(&f.borrower, &expiring, &P), Err(Ok(Error::OfferExpired)));

    f.set_nav(97_000_000_000_000, NOW + DAY - 600);
    f.desk().margin_call(&f.lender, &trade);
    assert_eq!(f.desk().try_claim_default(&f.lender, &trade), Err(Ok(Error::MarginDeadlineNotPassed)));
}

#[test]
fn math_errors_and_extremes_are_typed() {
    let f = setup();
    let bad_price = PriceData { price: 0, timestamp: NOW };
    assert_eq!(math::collateral_required(&f.env, P, 200, &bad_price, 14, 7, 7), Err(Error::PriceNotPositive));
    assert_eq!(math::pow10(&f.env, 31), Err(Error::MathOverflow));
    assert_eq!(math::mul_div_ceil(&f.env, i128::MAX, i128::MAX, 1), Err(Error::MathOverflow));
    assert_eq!(math::accrual(&f.env, 0, 525, 1_000, DAY, DAY), Err(Error::InvalidAmount));
    assert_eq!(math::required_value(&f.env, 0, 100), Err(Error::InvalidAmount));

    // P-03: interest is monotonic in time and zero at elapsed 0 when min_accrual is 0.
    let mut prev = 0i128;
    for secs in [0u64, 1, 60, 3_600, 86_400, 7 * 86_400] {
        let (interest, _) = math::accrual(&f.env, P, 525, 1_000, secs, 0).unwrap();
        assert!(interest >= prev);
        prev = interest;
    }
    assert_eq!(math::accrual(&f.env, P, 525, 1_000, 0, 0).unwrap().0, 0);
    assert_eq!(math::accrual(&f.env, P, 525, 1_000, 7 * 86_400, 0).unwrap().0, 1_020_833_333);
}

#[test]
fn error_codes_are_frozen() {
    // Every code is frozen by docs/02 §9. All variants below are triggered by tests in this file
    // except the defensive ones: AlreadyInitialized (constructor runs once), NotInitialized
    // (contract config is always written at construction) and Overflow (amounts are capped at
    // MAX_AMOUNT, so i128 sums cannot overflow through the public ABI).
    let all = [
        (Error::AlreadyInitialized, 1u32),
        (Error::NotInitialized, 2),
        (Error::Unauthorized, 3),
        (Error::NotFound, 4),
        (Error::InvalidAmount, 5),
        (Error::InvalidParam, 6),
        (Error::CollateralNotEligible, 7),
        (Error::CashNotEligible, 8),
        (Error::HaircutTooHigh, 9),
        (Error::OfferNotFound, 10),
        (Error::OfferClosed, 11),
        (Error::OfferExpired, 12),
        (Error::InsufficientEscrow, 13),
        (Error::MinFillNotMet, 14),
        (Error::StalePrice, 15),
        (Error::NoPrice, 16),
        (Error::PriceNotPositive, 17),
        (Error::CounterpartyNotAuthorized, 18),
        (Error::TradeNotOpen, 19),
        (Error::NotMature, 20),
        (Error::GraceNotElapsed, 21),
        (Error::MarginHealthy, 22),
        (Error::MarginCallActive, 23),
        (Error::MarginDeadlineNotPassed, 24),
        (Error::MarginUnhealthy, 25),
        (Error::HoldNotReady, 26),
        (Error::NoHold, 27),
        (Error::MathOverflow, 28),
        (Error::Paused, 29),
        (Error::SameToken, 30),
        (Error::FeeTooHigh, 31),
        (Error::TermOutOfBounds, 32),
        (Error::ExpiryInPast, 33),
        (Error::Overflow, 34),
    ];
    assert_eq!(all.len(), 34);
    for (err, code) in all {
        assert_eq!(err as u32, code);
    }
}

#[test]
fn worked_end_to_end_scenario() {
    let f = setup();

    // Step 2: NAV is 1.0000 from setup.
    assert_eq!(f.oracle().lastprice(&tibill(&f.env)).unwrap().price, NAV_PAR);

    // Step 3: lender escrows 100,000 TUSDC with a 1,000 TUSDC minimum fill.
    let offer1 = f.post(P, 10_000_000_000, 525, 200, 7 * DAY, NOW + DAY);
    assert_eq!(offer1, 1);
    assert_eq!(f.cash_tok().balance(&f.desk), P);

    // Step 4: atomic open — 102,000 TBILL in, 100,000 TUSDC out.
    let trade1 = f.desk().open(&f.borrower, &offer1, &P);
    assert_eq!(trade1, 1);
    let trade = f.desk().get_trade(&trade1).unwrap();
    assert_eq!(trade.collateral_amount, 1_020_000_000_000);
    assert_eq!(trade.principal, P);

    // Steps 5–8: NAV shock, margin call, top-up, close after one day of accrual.
    f.advance(DAY);
    f.set_nav(97_000_000_000_000, NOW + DAY - 600);
    let quote = f.desk().quote(&trade1).unwrap();
    assert_eq!(quote.ratio_bps, 9_892);
    assert_eq!(quote.top_up_needed, 21_388_960_482);

    f.desk().margin_call(&f.lender, &trade1);
    assert_eq!(f.desk().get_trade(&trade1).unwrap().margin_deadline_ts, NOW + DAY + 3_600);

    f.desk().top_up(&f.borrower, &trade1, &21_388_960_482);
    assert_eq!(f.desk().get_trade(&trade1).unwrap().collateral_amount, 1_041_388_960_482);

    let borrower_cash = f.cash_tok().balance(&f.borrower);
    let borrower_coll = f.coll_tok().balance(&f.borrower);
    f.desk().close(&f.borrower, &trade1);
    assert_eq!(borrower_cash - f.cash_tok().balance(&f.borrower), 1_000_145_833_333);
    assert_eq!(f.coll_tok().balance(&f.borrower) - borrower_coll, 1_041_388_960_482);
    assert_eq!(f.desk().get_trade(&trade1).unwrap().status, TradeStatus::Closed);

    // Steps 9–10: 50,000 TUSDC at 6% / 3% haircut / 60 s against NAV 0.97.
    let now = f.env.ledger().timestamp();
    let offer2 = f.desk().post_offer(
        &f.lender,
        &f.cash,
        &f.collateral,
        &500_000_000_000i128,
        &0i128,
        &600u32,
        &300u32,
        &60u64,
        &(now + 600),
    );
    assert_eq!(offer2, 2);
    let trade2 = f.desk().open(&f.borrower, &offer2, &500_000_000_000i128);
    assert_eq!(trade2, 2);
    assert_eq!(f.desk().get_trade(&trade2).unwrap().collateral_amount, 530_927_835_052);

    // Steps 11–12: 130 s later (60 s term + 60 s grace) the lender claims default.
    f.advance(130);
    let oracle_price = f.oracle().lastprice(&tibill(&f.env)).unwrap();
    let price = PriceData { price: oracle_price.price, timestamp: oracle_price.timestamp };
    let (interest, _) = math::accrual(&f.env, 500_000_000_000, 600, 1_000, 86_400, DAY).unwrap();
    assert_eq!(interest, 83_333_333);
    let debt = 500_000_000_000i128 + interest;
    let (lender_units, excess) =
        math::default_split(&f.env, 530_927_835_052, debt, &price, 14, 7, 7).unwrap();
    assert_eq!(lender_units, 515_549_828_179);
    assert_eq!(excess, 15_378_006_873);

    let lender_coll = f.coll_tok().balance(&f.lender);
    let borrower_coll = f.coll_tok().balance(&f.borrower);
    f.desk().claim_default(&f.lender, &trade2);
    assert_eq!(f.desk().get_trade(&trade2).unwrap().status, TradeStatus::Defaulted);
    assert_eq!(f.coll_tok().balance(&f.lender) - lender_coll, lender_units);
    assert_eq!(f.coll_tok().balance(&f.borrower) - borrower_coll, excess);
    assert_eq!(lender_units + excess, 530_927_835_052);
}

#[test]
fn random_action_sequence_keeps_escrow_and_collateral_invariants() {
    let f = setup();
    let collateral_total = || {
        f.coll_tok().balance(&f.borrower)
            + f.coll_tok().balance(&f.desk)
            + f.coll_tok().balance(&f.lender)
            + f.coll_tok().balance(&f.fee_recipient)
    };
    let total_before = collateral_total();
    let mut offers: std::vec::Vec<u64> = std::vec::Vec::new();
    let mut trades: std::vec::Vec<u64> = std::vec::Vec::new();
    let mut seed: u64 = 0x9e37_79b9_7f4a_7c15;
    let mut next = || {
        seed = seed.wrapping_mul(6_364_136_223_846_793_005).wrapping_add(1_442_695_040_888_963_407);
        seed >> 33
    };

    for _ in 0..48 {
        match next() % 4 {
            0 => {
                let principal = 10_000_000_000i128 + (next() % 3) as i128 * 10_000_000_000i128;
                let id = f.post(principal, 0, 525, 200, 7 * DAY, NOW + DAY);
                offers.push(id);
            }
            1 => {
                if let Some(id) = offers.pop() {
                    let remaining = f.desk().get_offer(&id).unwrap().principal_remaining;
                    if remaining > 0 {
                        let tid = f.desk().open(&f.borrower, &id, &remaining);
                        trades.push(tid);
                    }
                }
            }
            2 => {
                if let Some(id) = offers.pop() {
                    if f.desk().get_offer(&id).unwrap().status == OfferStatus::Open {
                        f.desk().cancel_offer(&f.lender, &id);
                    }
                }
            }
            _ => {
                if let Some(tid) = trades.pop() {
                    f.desk().close(&f.borrower, &tid);
                }
            }
        }
        f.advance(60);
        let rec = f.desk().reconcile(&f.cash);
        assert!(rec.balance >= rec.escrowed);
        assert_eq!(collateral_total(), total_before);
    }

    for id in offers {
        if f.desk().get_offer(&id).unwrap().status == OfferStatus::Open {
            f.desk().cancel_offer(&f.lender, &id);
        }
    }
    for tid in trades {
        f.desk().close(&f.borrower, &tid);
    }
    let rec = f.desk().reconcile(&f.cash);
    assert_eq!(rec.balance, rec.escrowed);
    assert_eq!(rec.escrowed, 0);
    assert_eq!(collateral_total(), total_before);
}
