//! Issuer authorization checks against Stellar Asset Contracts.

use soroban_sdk::{token, Address, Env};

use crate::errors::Error;

/// Reads `authorized(id)` from a Stellar Asset Contract.
///
/// * `Ok(true)`  → recipient may receive the asset.
/// * `Ok(false)` → issuer has not authorised the recipient.
/// * `Err(_)`    → the token has no `authorized` entrypoint (not a SAC), so the
///   desk treats it as unrestricted. This is the documented fail-open path for
///   non-SAC tokens (docs/02 §8.1).
///
/// Never panics: compliance must not be able to brick a repayment.
pub fn is_authorized(env: &Env, token_addr: &Address, who: &Address) -> bool {
    let client = token::StellarAssetClient::new(env, token_addr);
    match client.try_authorized(who) {
        // `try_*` wraps the invoke result: Ok(Ok(value)) on success.
        Ok(Ok(authorized)) => authorized,
        _ => true,
    }
}

pub fn require_authorized(env: &Env, token_addr: &Address, who: &Address) -> Result<(), Error> {
    if is_authorized(env, token_addr, who) {
        Ok(())
    } else {
        Err(Error::CounterpartyNotAuthorized)
    }
}
