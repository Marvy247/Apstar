#![allow(unused_must_use)]

extern crate std;

use soroban_sdk::testutils::{Address as _, Ledger};
use soroban_sdk::{Address, Env, Symbol};

use crate::{ApstarOracle, ApstarOracleClient, Asset, Error};

const NOW: u64 = 1_700_000_000;

fn deploy(env: &Env, max_move_bps: u32, max_history: u32) -> (Address, ApstarOracleClient<'_>) {
    let admin = Address::generate(env);
    let id = env.register(
        ApstarOracle,
        (admin.clone(), 14u32, 300u32, max_move_bps, max_history),
    );
    env.mock_all_auths();
    let client = ApstarOracleClient::new(env, &id);
    (admin, client)
}

fn asset(env: &Env) -> Asset {
    Asset::Other(Symbol::new(env, "TBILL"))
}

#[test]
fn constructor_stores_config() {
    let env = Env::default();
    env.ledger().set_timestamp(NOW);
    let (admin, client) = deploy(&env, 0, 288);

    let cfg = client.get_config();
    assert_eq!(cfg.admin, admin);
    assert_eq!(cfg.decimals, 14);
    assert_eq!(cfg.resolution, 300);
    assert_eq!(cfg.max_history, 288);
    assert_eq!(cfg.max_move_bps, 0);
    assert_eq!(client.decimals(), 14);
    assert_eq!(client.resolution(), 300);
    assert_eq!(client.base(), Asset::Other(Symbol::new(&env, "USD")));
}

#[test]
fn register_asset_rules() {
    let env = Env::default();
    let (admin, client) = deploy(&env, 0, 288);
    let a = asset(&env);

    client.register_asset(&admin, &a);
    assert_eq!(client.assets().len(), 1);

    let dup = client.try_register_asset(&admin, &a);
    assert_eq!(dup, Err(Ok(Error::AssetAlreadyRegistered)));

    let stranger = Address::generate(&env);
    let other = Asset::Other(Symbol::new(&env, "OTHER"));
    let unauth = client.try_register_asset(&stranger, &other);
    assert_eq!(unauth, Err(Ok(Error::Unauthorized)));
}

#[test]
fn set_price_normalises_to_resolution_bucket() {
    let env = Env::default();
    env.ledger().set_timestamp(NOW);
    let (admin, client) = deploy(&env, 0, 288);
    let a = asset(&env);
    client.register_asset(&admin, &a);

    client.set_price(&admin, &a, &100_000_000_000_000i128, &(NOW - 1));
    let latest = client.lastprice(&a).unwrap();
    assert_eq!(latest.timestamp, (NOW - 1) / 300 * 300);
    assert_eq!(latest.price, 100_000_000_000_000);

    let exact = client.price(&a, &latest.timestamp).unwrap();
    assert_eq!(exact, latest);
}

#[test]
fn price_lookup_normalises_query_timestamp() {
    let env = Env::default();
    env.ledger().set_timestamp(NOW);
    let (admin, client) = deploy(&env, 0, 288);
    let a = asset(&env);
    client.register_asset(&admin, &a);

    let ts = NOW - 600;
    client.set_price(&admin, &a, &97_000_000_000_000i128, &ts);
    let bucket = ts / 300 * 300;

    assert!(client.price(&a, &bucket).is_some());
    assert!(client.price(&a, &(bucket + 1)).is_some());
    assert!(client.price(&a, &(bucket - 300)).is_none());
}

#[test]
fn unknown_asset_views_return_none() {
    let env = Env::default();
    let (_admin, client) = deploy(&env, 0, 288);
    let unknown = Asset::Other(Symbol::new(&env, "NOPE"));

    assert!(client.lastprice(&unknown).is_none());
    assert!(client.price(&unknown, &NOW).is_none());
    assert!(client.prices(&unknown, &10).is_none());
    assert!(client.series(&unknown).is_none());
}

#[test]
fn rejects_non_positive_price() {
    let env = Env::default();
    env.ledger().set_timestamp(NOW);
    let (admin, client) = deploy(&env, 0, 288);
    let a = asset(&env);
    client.register_asset(&admin, &a);

    assert_eq!(
        client.try_set_price(&admin, &a, &0i128, &NOW),
        Err(Ok(Error::PriceNotPositive))
    );
    assert_eq!(
        client.try_set_price(&admin, &a, &-1i128, &NOW),
        Err(Ok(Error::PriceNotPositive))
    );
}

#[test]
fn rejects_future_timestamp_beyond_skew() {
    let env = Env::default();
    env.ledger().set_timestamp(NOW);
    let (admin, client) = deploy(&env, 0, 288);
    let a = asset(&env);
    client.register_asset(&admin, &a);

    assert_eq!(
        client.try_set_price(&admin, &a, &100_000_000_000_000i128, &(NOW + 61)),
        Err(Ok(Error::FutureTimestamp))
    );
    // Exactly at the skew boundary is accepted.
    client.set_price(&admin, &a, &100_000_000_000_000i128, &(NOW + 60));
}

#[test]
fn move_guard_blocks_large_moves() {
    let env = Env::default();
    env.ledger().set_timestamp(NOW);
    let (admin, client) = deploy(&env, 1_000, 288);
    let a = asset(&env);
    client.register_asset(&admin, &a);

    client.set_price(&admin, &a, &100_000_000_000_000i128, &NOW);
    // 20% move in a later bucket.
    assert_eq!(
        client.try_set_price(&admin, &a, &120_000_000_000_000i128, &(NOW + 300)),
        Err(Ok(Error::PriceMoveTooLarge))
    );
    // 5% move passes.
    client.set_price(&admin, &a, &105_000_000_000_000i128, &(NOW + 600));
}

#[test]
fn prices_returns_newest_first_and_clamps() {
    let env = Env::default();
    env.ledger().set_timestamp(NOW);
    let (admin, client) = deploy(&env, 0, 288);
    let a = asset(&env);
    client.register_asset(&admin, &a);

    for i in 0..5u64 {
        client.set_price(&admin, &a, &(100_000_000_000_000i128 + i as i128), &(NOW - 3_000 + i * 300));
    }

    let points = client.prices(&a, &3).unwrap();
    assert_eq!(points.len(), 3);
    assert!(points.get(0).unwrap().timestamp >= points.get(1).unwrap().timestamp);

    let clamped_low = client.prices(&a, &0).unwrap();
    assert_eq!(clamped_low.len(), 1);

    let clamped_high = client.prices(&a, &10_000).unwrap();
    assert_eq!(clamped_high.len(), 5);
}

#[test]
fn pruning_keeps_max_history_points() {
    let env = Env::default();
    env.ledger().set_timestamp(NOW);
    let (admin, client) = deploy(&env, 0, 8);
    let a = asset(&env);
    client.register_asset(&admin, &a);

    for i in 0..13u64 {
        client.set_price(&admin, &a, &100_000_000_000_000i128, &(NOW - 13 * 300 + i * 300));
    }

    let meta = client.series(&a).unwrap();
    assert_eq!(meta.count, 8);
    assert_eq!(client.prices(&a, &100).unwrap().len(), 8);
}

#[test]
fn set_max_move_bps_updates_config() {
    let env = Env::default();
    let (admin, client) = deploy(&env, 0, 288);
    client.set_max_move_bps(&admin, &2_500);
    assert_eq!(client.get_config().max_move_bps, 2_500);
    assert!(client.try_set_max_move_bps(&admin, &10_001).is_err());
}

#[test]
fn set_admin_transfers_control() {
    let env = Env::default();
    env.ledger().set_timestamp(NOW);
    let (admin, client) = deploy(&env, 0, 288);
    let next = Address::generate(&env);

    client.set_admin(&admin, &next);
    assert_eq!(client.get_config().admin, next);

    let a = asset(&env);
    assert_eq!(client.try_register_asset(&admin, &a), Err(Ok(Error::Unauthorized)));
    client.register_asset(&next, &a);
}

#[test]
fn series_survives_ledger_advance() {
    let env = Env::default();
    env.ledger().set_timestamp(NOW);
    let (admin, client) = deploy(&env, 0, 288);
    let a = asset(&env);
    client.register_asset(&admin, &a);
    client.set_price(&admin, &a, &100_000_000_000_000i128, &NOW);

    env.ledger().set_timestamp(NOW + 20 * 86_400);
    assert!(client.lastprice(&a).is_some());
}
