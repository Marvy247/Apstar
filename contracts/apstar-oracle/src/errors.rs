//! Oracle error enum; codes are frozen by docs/04 §5.

use soroban_sdk::contracterror;

/// Oracle errors. Codes are frozen by doc 04 §5; append only.
#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum Error {
    AlreadyInitialized = 1,
    NotInitialized = 2,
    Unauthorized = 3,
    AssetNotRegistered = 4,
    AssetAlreadyRegistered = 5,
    TooManyAssets = 6,
    PriceNotPositive = 7,
    FutureTimestamp = 8,
    PriceMoveTooLarge = 9,
    InvalidParam = 10,
    MathOverflow = 11,
}
