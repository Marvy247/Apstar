// AP-020 smoke test: calls version() on the desk and lastprice() on the oracle
// through the generated TypeScript bindings. Public read-only simulation.
import { loadDeployment, getNetwork } from '@apstar/config'
import { Client as DeskClient } from '@apstar/bindings-desk'
import { Client as OracleClient } from '@apstar/bindings-oracle'

async function main() {
  const manifest = loadDeployment()
  const network = getNetwork('testnet')
  const base = {
    networkPassphrase: network.passphrase,
    rpcUrl: network.rpcUrl,
    publicKey: manifest.roles.deployer,
  }

  const desk = new DeskClient({ ...base, contractId: manifest.contracts.desk.id })
  const versionTx = await desk.version()
  console.log('desk.version =', versionTx.result)

  const oracle = new OracleClient({ ...base, contractId: manifest.contracts.oracle.id })
  const priceTx = await oracle.lastprice({ asset: { tag: 'Other', values: ['TBILL'] } })
  console.log('oracle.lastprice(TBILL) =', priceTx.result)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
