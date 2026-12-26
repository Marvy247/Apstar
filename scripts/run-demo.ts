// Live testnet lifecycle script (AP-054).
// Usage:
//   pnpm demo --offer-only       post one open demo offer (for the desk screen)
//   pnpm demo                    full lifecycle: offer, open, NAV shock, margin call, top-up, close
//   pnpm demo --with-defaults    also run the default and compliance-hold scenes (waits ~2 min)
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { appendEvidence, addressOf, assetAuthorized, assetBalance, desk, loadEnv, manifest, oracle, retry, submit, tbillAs, unwrapOk, type EvidenceTx } from './lib/demo-chain'

interface StepRecord extends EvidenceTx {
  label: string
}

const entries: StepRecord[] = []
let prefix = `demo_${Date.now()}`

function record(keySuffix: string, step: string, txHash: string, description: string, expect?: string[]) {
  const key = `${prefix}_${keySuffix}`
  entries.push({ key, label: step, txHash, description, expect })
  appendEvidence([{ key, txHash, description, expect }])
}

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(`ASSERT: ${message}`)
}

function fmt(units: bigint): string {
  return (Number(units) / 1e7).toLocaleString('en-US', { maximumFractionDigits: 7 })
}

async function balance(code: 'TBILL' | 'TUSDC', address: string): Promise<bigint> {
  return retry(`${code} balance`, () => assetBalance(code, address))
}

async function lastPrice(): Promise<bigint> {
  const tx = await retry('lastprice read', () => oracle('deployer').lastprice({ asset: { tag: 'Other', values: ['TBILL'] } }))
  return tx.result ? BigInt(tx.result.price) : 0n
}

async function publishNav(price: bigint, label: string, key: string) {
  const m = manifest()
  const sent = await submit(label, () =>
    oracle('issuer').set_price({
      admin: m.roles.issuer,
      asset: { tag: 'Other', values: ['TBILL'] },
      price,
      timestamp: BigInt(Math.floor(Date.now() / 1000)),
    }),
  )
  const seen = await lastPrice()
  assert(seen === price, `${label}: expected NAV ${price}, got ${seen}`)
  record(key, label, sent.hash, `Publish NAV ${(Number(price) / 1e14).toFixed(4)}`)
  return sent
}

async function postOffer(opts: {
  lender: string
  principal: bigint
  rateBps: number
  termSecs: number
  haircutBps: number
  minFill?: bigint
  label: string
  key: string
}): Promise<bigint> {
  const m = manifest()
  const now = Math.floor(Date.now() / 1000)
  const sent = await submit(opts.label, () =>
    desk('lender').post_offer({
      maker: opts.lender,
      cash_token: m.assets.TUSDC.sac,
      collateral_token: m.assets.TBILL.sac,
      principal_max: opts.principal,
      min_fill: opts.minFill ?? 0n,
      rate_bps: opts.rateBps,
      haircut_bps: opts.haircutBps,
      term_secs: BigInt(opts.termSecs),
      expiry_ts: BigInt(now + Math.max(opts.termSecs + 3600, 3600)),
    }),
  )
  const offerId = BigInt(String(unwrapOk(sent.result) ?? 0))
  assert(offerId > 0n, `${opts.label}: no offer id returned`)
  const check = await retry('get_offer read', () => desk('deployer').get_offer({ offer_id: offerId }))
  assert(check.result?.status === 0, `${opts.label}: offer ${offerId} is not Open`)
  assert(BigInt(check.result.principal_remaining) === opts.principal, `${opts.label}: principal mismatch`)
  record(opts.key, opts.label, sent.hash, `Post offer #${offerId}: ${fmt(opts.principal)} TUSDC at ${(opts.rateBps / 100).toFixed(2)}%`, ['offer_posted'])
  console.log(`  -> offer #${offerId}`)
  return offerId
}

async function openTrade(offerId: bigint, principal: bigint, label: string, key: string): Promise<bigint> {
  const borrower = addressOf('borrower')
  const m = manifest()
  const beforeCash = await balance('TUSDC', borrower)
  const beforeCollateral = await balance('TBILL', borrower)
  const sent = await submit(label, () => desk('borrower').open({ borrower, offer_id: offerId, principal }))
  const tradeId = BigInt(String(unwrapOk(sent.result) ?? 0))
  assert(tradeId > 0n, `${label}: no trade id returned`)
  const trade = await retry('get_trade read', () => desk('deployer').get_trade({ trade_id: tradeId }))
  assert(trade.result, `${label}: trade ${tradeId} not found`)
  assert(trade.result.status === 0, `${label}: trade ${tradeId} is not Open`)
  assert(BigInt(trade.result.principal) === principal, `${label}: principal mismatch`)
  const expectedCollateral = BigInt(Math.ceil(Number(principal) * 1.02))
  assert(BigInt(trade.result.collateral_amount) >= expectedCollateral, `${label}: collateral too low`)
  const afterCash = await balance('TUSDC', borrower)
  const afterCollateral = await balance('TBILL', borrower)
  assert(afterCash - beforeCash === principal, `${label}: borrower cash did not increase by principal`)
  assert(beforeCollateral - afterCollateral === BigInt(trade.result.collateral_amount), `${label}: collateral transfer mismatch`)
  assert(m.assets.TUSDC.sac !== m.assets.TBILL.sac, 'cash and collateral cannot be the same asset')
  record(key, label, sent.hash, `Atomic open trade #${tradeId}: ${fmt(principal)} TUSDC, ${fmt(BigInt(trade.result.collateral_amount))} TBILL collateral`, ['trade_opened'])
  console.log(`  -> trade #${tradeId}`)
  return tradeId
}

async function main() {
  loadEnv()
  const args = new Set(process.argv.slice(2))
  if (args.has('--help') || args.has('-h')) {
    console.log('Usage: pnpm demo [--offer-only] [--with-defaults] [--hold-only]')
    return
  }
  const m = manifest()
  for (const [name, value] of Object.entries({
    DEPLOYER_SECRET: process.env.DEPLOYER_SECRET,
    ISSUER_SECRET: process.env.ISSUER_SECRET,
    LENDER_SECRET: process.env.LENDER_SECRET,
    BORROWER_SECRET: process.env.BORROWER_SECRET,
  })) {
    if (!value) throw new Error(`Missing ${name}. Copy .env.example to .env.local and run pnpm bootstrap.`)
  }
  prefix = `demo_${Math.floor(Date.now() / 1000)}`
  const lender = addressOf('lender')
  const borrower = addressOf('borrower')
  console.log(`\nApstar live demo on testnet (${m.network}) — desk ${m.contracts.desk.id.slice(0, 8)}…\n`)

  if (args.has('--hold-only')) {
    await holdScene()
    summary()
    return
  }

  if (!args.has('--offer-only')) {
    // Step 1: prerequisites
    for (const [name, addr] of [
      ['lender', lender],
      ['borrower', borrower],
      ['fee recipient', addressOf('feeRecipient')],
    ] as const) {
      assert(await assetAuthorized('TBILL', addr), `${name} (${addr}) is not authorized on TBILL; run pnpm deploy-testnet`)
    }
    assert((await balance('TUSDC', lender)) > 0n, 'lender has no TUSDC; run pnpm deploy-testnet')
    assert((await lastPrice()) > 0n, 'oracle has no TBILL price; run pnpm deploy-testnet first')
    console.log('ok  prerequisites: authorizations and oracle price present')
  }

  // Step 2: NAV 1.0000 (only needed for the full flow; an open offer works with the current NAV too)
  if (!args.has('--offer-only')) {
    await publishNav(100_000_000_000_000n, 'Publish NAV 1.0000', 'nav_par')
  }

  // Step 3: post offer
  const offerId = await postOffer({
    lender,
    principal: 1_000_000_000_000n,
    rateBps: 525,
    termSecs: 604_800,
    haircutBps: 200,
    label: 'Post offer 100,000 TUSDC @ 5.25%',
    key: 'offer_posted',
  })

  if (args.has('--offer-only')) {
    summary()
    return
  }

  // Step 4: open 100,000 as borrower
  const tradeId = await openTrade(offerId, 1_000_000_000_000n, 'Open repo 100,000 TUSDC', 'open_atomic_dvp')

  // Step 5: NAV shock to 0.97
  await publishNav(97_000_000_000_000n, 'Publish NAV 0.9700', 'nav_shock')

  // Step 6: margin call
  let quote = (await retry('quote read', () => desk('deployer').quote({ trade_id: tradeId }))).result
  assert(quote, 'quote missing after open')
  assert(quote.status === 0, `expected Open before margin call, got status ${quote.status}`)
  const call = await submit('Margin call', () => desk('lender').margin_call({ lender, trade_id: tradeId }))
  quote = (await retry('quote read', () => desk('deployer').quote({ trade_id: tradeId }))).result
  assert(quote, 'quote missing after margin call')
  assert(quote.status === 1, `expected MarginCalled, got status ${quote.status}`)
  assert(Number(quote.ratio_bps) < 10_100, `expected unhealthy ratio, got ${quote.ratio_bps}`)
  record('margin_call', 'Margin call', call.hash, `Margin call on trade #${tradeId} at ratio ${quote.ratio_bps} bps`, ['margin_called'])
  console.log(`  ratio ${quote.ratio_bps} bps`)

  // Step 7: top up to 101%
  if (BigInt(quote.top_up_needed) > 0n) {
    const amount = BigInt(quote.top_up_needed)
    const top = await submit('Top up collateral', () => desk('borrower').top_up({ borrower, trade_id: tradeId, amount }))
    record('collateral_topup', 'Top up collateral', top.hash, `Top up ${fmt(amount)} TBILL on trade #${tradeId}`, ['collateral_topped'])
  }
  quote = (await retry('quote read', () => desk('deployer').quote({ trade_id: tradeId }))).result
  assert(quote, 'quote missing after top-up')
  assert(Number(quote.ratio_bps) >= 10_100, `ratio after top-up is ${quote.ratio_bps}, expected >= 10100`)
  console.log(`  ratio after top-up: ${quote.ratio_bps} bps`)

  // Step 8: close
  const beforeCollateral = await balance('TBILL', borrower)
  const close = await submit('Close repo', () => desk('borrower').close({ borrower, trade_id: tradeId }))
  const closed = await retry('get_trade read', () => desk('deployer').get_trade({ trade_id: tradeId }))
  assert(closed.result?.status === 2, `expected Closed, got status ${closed.result?.status}`)
  const afterCollateral = await balance('TBILL', borrower)
  assert(afterCollateral >= beforeCollateral, 'borrower collateral did not increase on close')
  record('trade_close', 'Close repo', close.hash, `Repurchase trade #${tradeId}; collateral returned`, ['trade_closed'])
  console.log(`  borrower TBILL +${fmt(afterCollateral - beforeCollateral)}`)

  if (args.has('--with-defaults')) {
    await defaultScene()
    await holdScene()
  }

  summary()
}

async function defaultScene() {
  const lender = addressOf('lender')
  const borrower = addressOf('borrower')
  console.log('\nDefault scene: 60 s term, wait for maturity + grace, claim default')
  const offerId = await postOffer({
    lender,
    principal: 100_000_000_000n,
    rateBps: 500,
    termSecs: 60,
    haircutBps: 200,
    label: 'Post 60 s offer 10,000 TUSDC',
    key: 'default_offer_posted',
  })
  const tradeId = await openTrade(offerId, 100_000_000_000n, 'Open 60 s repo', 'default_open')
  const lenderBefore = await balance('TBILL', lender)
  const waitUntil = Math.floor(Date.now() / 1000) + 135
  console.log(`  waiting ${Math.max(0, waitUntil - Math.floor(Date.now() / 1000))} s for maturity + grace…`)
  await new Promise((r) => setTimeout(r, Math.max(0, waitUntil * 1000 - Date.now())))
  const claim = await submit('Claim default', () => desk('lender').claim_default({ lender, trade_id: tradeId }))
  const trade = await retry('get_trade read', () => desk('deployer').get_trade({ trade_id: tradeId }))
  assert(trade.result?.status === 3, `expected Defaulted, got status ${trade.result?.status}`)
  const lenderAfter = await balance('TBILL', lender)
  assert(lenderAfter > lenderBefore, 'lender did not receive collateral on default')
  record('claim_default', 'Claim default', claim.hash, `Claim default on trade #${tradeId}; collateral delivered to lender`, ['trade_defaulted'])
  void borrower
}

async function holdScene() {
  const lender = addressOf('lender')
  const borrower = addressOf('borrower')
  console.log('\nHold scene: open, deauthorize borrower, close, reauthorize, release hold')
  try {
    const offerId = await postOffer({
      lender,
      principal: 100_000_000_000n,
      rateBps: 510,
      termSecs: 3600,
      haircutBps: 200,
      label: 'Post hold-scene offer',
      key: 'hold_offer_posted',
    })
    const tradeId = await openTrade(offerId, 100_000_000_000n, 'Open hold-scene repo', 'hold_open')
    const deauth = await submit('Deauthorize borrower on TBILL', () => tbillAs('issuer').set_authorized({ id: borrower, authorize: false }))
    record('deauthorize_borrower', 'Deauthorize borrower', deauth.hash, 'Issuer revokes borrower TBILL authorization')
    const close = await submit('Close with unauthorized recipient', () => desk('borrower').close({ borrower, trade_id: tradeId }))
    const trade = await retry('get_trade read', () => desk('deployer').get_trade({ trade_id: tradeId }))
    assert(trade.result, 'hold-scene trade missing')
    assert(trade.result.status === 2, `expected Closed, got status ${trade.result.status}`)
    assert((trade.result.holds ?? []).length > 0, 'no compliance hold was created')
    record('trade_close_with_hold', 'Close with unauthorized recipient', close.hash, `Close trade #${tradeId}; delivery held for borrower`, ['hold_created'])
    const reauth = await submit('Reauthorize borrower on TBILL', () => tbillAs('issuer').set_authorized({ id: borrower, authorize: true }))
    record('reauthorize_borrower', 'Reauthorize borrower', reauth.hash, 'Issuer restores borrower TBILL authorization')
    const release = await submit('Release hold', () => desk('deployer').release_hold({ trade_id: tradeId, index: 0 }))
    const after = await retry('get_trade read', () => desk('deployer').get_trade({ trade_id: tradeId }))
    assert((after.result?.holds ?? []).length === 0, 'hold was not released')
    record('release_hold', 'Release hold', release.hash, 'Release compliance hold on trade #' + tradeId, ['hold_released'])
  } catch (err) {
    try {
      if (!(await assetAuthorized('TBILL', borrower))) {
        const fix = await submit('Reauthorize borrower on TBILL (cleanup)', () => tbillAs('issuer').set_authorized({ id: borrower, authorize: true }))
        record('reauthorize_borrower_cleanup', 'Reauthorize borrower (cleanup)', fix.hash, 'Restore borrower TBILL authorization after hold scene')
      }
    } catch (cleanupErr) {
      console.error(`  cleanup failed: ${(cleanupErr as Error).message}`)
    }
    throw err
  }
}

function summary() {
  console.log('\nSummary')
  console.log('-------')
  for (const e of entries) {
    console.log(`  ${e.label.padEnd(38)} ${e.txHash}`)
  }
  console.log(`\n${entries.length} transactions recorded in evidence/evidence.json. Run "pnpm verify" to re-check them.\n`)
}

if (!existsSync(resolve(process.cwd(), 'deployments/testnet.json'))) {
  console.error('deployments/testnet.json not found. Run pnpm deploy-testnet first.')
  process.exit(1)
}

main().catch((err) => {
  console.error(`\nFAILED: ${err instanceof Error ? err.message : String(err)}\n`)
  process.exit(1)
})
