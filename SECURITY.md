# Security policy

Apstar is a **hackathon testnet demo**. The contracts are unaudited and handle only labelled test assets. Do not use
them with real funds.

## Scope

- Soroban contracts in `contracts/`
- Web app and API routes in `dashboard/`
- Setup scripts in `scripts/`

## Reporting a vulnerability

Open a private security advisory on the repository, or contact the maintainers through the hackathon team channel.
Please include the affected path, a reproduction, and the impact. Do not open a public issue for an unfixed
vulnerability.

We aim to acknowledge reports within 3 working days and to agree a disclosure date within 90 days.

## Secrets

- Never commit `.env.local`, secret keys, `DATABASE_URL` credentials or `CRON_SECRET`.
- `.env.example` contains variable names and local demo values only.
- If a secret leaks, rotate it and rotate the demo keys (they hold testnet funds only).

## Known limitations

- Contracts are unaudited.
- The demo oracle admin, issuer, lender and borrower keys are generated for the demo; they are not managed by an HSM
  or multisig.
- The UI wallet flow has not yet completed a full browser QA pass.
