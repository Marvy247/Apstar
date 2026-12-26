/**
 * Browser-safe chain constants for the live testnet deployment.
 * They mirror deployments/testnet.json (a Vitest check enforces the match).
 * Public keys only: never put a secret in a NEXT_PUBLIC_* value.
 */
export const PUBLIC_CHAIN = {
  networkPassphrase: 'Test SDF Network ; September 2015',
  rpcUrl: 'https://soroban-testnet.stellar.org',
  deskId: 'CAS3GP3O4V6GO5PX33HKMIA65XETAXTTHPKXVS2IHVHXSWWO7MJYL4NO',
  oracleId: 'CBZ5X6LDTW7B25MSITGWTNRQRPJX4MCBK2B7LSTM7NEY7TGZVNB6UEPW',
  tbillSac: 'CDH5EF7AG4EB2GSDF7KWXAN6Y4WC755PRJJZ2REYVY2MNXHYXECMXN45',
  tusdcSac: 'CBNGH7APHBJHYG7J7SAO5QLOVYBLF6NDZZ5YRYERDWZX4ORFVPX6O7UY',
  collateralAsset: { tag: 'Other' as const, values: ['TBILL'] as const },
  navDecimals: 14,
} as const
