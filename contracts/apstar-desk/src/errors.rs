//! Desk error enum; codes are frozen by docs/02 §9.

use soroban_sdk::contracterror;

/// Desk error codes, frozen by docs/02 §9. Append only; the UI maps the
/// discriminant to human copy.
#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum Error {
    AlreadyInitialized = 1,
    NotInitialized = 2,
    Unauthorized = 3,
    NotFound = 4,
    InvalidAmount = 5,
    InvalidParam = 6,
    CollateralNotEligible = 7,
    CashNotEligible = 8,
    HaircutTooHigh = 9,
    OfferNotFound = 10,
    OfferClosed = 11,
    OfferExpired = 12,
    InsufficientEscrow = 13,
    MinFillNotMet = 14,
    StalePrice = 15,
    NoPrice = 16,
    PriceNotPositive = 17,
    CounterpartyNotAuthorized = 18,
    TradeNotOpen = 19,
    NotMature = 20,
    GraceNotElapsed = 21,
    MarginHealthy = 22,
    MarginCallActive = 23,
    MarginDeadlineNotPassed = 24,
    MarginUnhealthy = 25,
    HoldNotReady = 26,
    NoHold = 27,
    MathOverflow = 28,
    Paused = 29,
    SameToken = 30,
    FeeTooHigh = 31,
    TermOutOfBounds = 32,
    ExpiryInPast = 33,
    Overflow = 34,
}
