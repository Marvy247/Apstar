import { describe, expect, it } from 'vitest'
import deployment from '../../../deployments/testnet.json'
import { PUBLIC_CHAIN } from './public-config'

describe('PUBLIC_CHAIN matches deployments/testnet.json', () => {
  it('pins the same public contract and asset addresses', () => {
    expect(PUBLIC_CHAIN.deskId).toBe(deployment.contracts.desk.id)
    expect(PUBLIC_CHAIN.oracleId).toBe(deployment.contracts.oracle.id)
    expect(PUBLIC_CHAIN.tbillSac).toBe(deployment.assets.TBILL.sac)
    expect(PUBLIC_CHAIN.tusdcSac).toBe(deployment.assets.TUSDC.sac)
    expect(PUBLIC_CHAIN.navDecimals).toBe(deployment.feeds.demo.decimals)
  })
})
