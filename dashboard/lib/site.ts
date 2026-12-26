export const SITE = {
  name: 'Apstar',
  tagline: 'Finance the Treasuries you already hold.',
  description:
    'A compliance-aware term repo desk for tokenized Treasuries on Stellar. Borrow against the fund shares you already hold, keep the yield, settle atomically.',
  network: 'testnet',
  networkLabel: 'Testnet',
  protocol: 'Protocol 30',
  repoUrl: 'https://github.com/Marvy247/Apstar',
  deadline: '2026-12-29T20:00:00Z',
  dataSource: (process.env.NEXT_PUBLIC_DATA_SOURCE ?? (process.env.DATABASE_URL ? 'chain' : 'fixture')) as 'fixture' | 'chain',
} as const

export const DEMO_ROLES = {
  lender: { label: 'Demo lender', short: 'Demo lender' },
  borrower: { label: 'Demo borrower', short: 'Demo borrower' },
  issuer: { label: 'Demo transfer agent', short: 'Demo issuer' },
  viewer: { label: 'Viewer', short: 'Viewer' },
} as const

export type RoleKey = keyof typeof DEMO_ROLES
