'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { toast } from 'sonner'

export type WalletStatus = 'disconnected' | 'connecting' | 'connected'
export type WalletMode = 'wallet' | 'demo'

type WalletState = {
  status: WalletStatus
  address: string | null
  mode: WalletMode | null
  network: string | null
  connect: () => Promise<void>
  connectDemo: (address?: string, label?: string) => void
  disconnect: () => void
}

const WalletContext = createContext<WalletState | null>(null)

const STORAGE_KEY = 'apstar.wallet'

/**
 * Wallet connection.
 *
 * The Stellar Wallets Kit is imported dynamically so it never enters the server
 * bundle and a missing extension cannot break the page. If no compatible wallet
 * is installed, the user can continue in an explicitly-labelled demo session
 * (no signing, no chain writes).
 */
export function WalletProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<WalletStatus>('disconnected')
  const [address, setAddress] = useState<string | null>(null)
  const [mode, setMode] = useState<WalletMode | null>(null)
  const [network, setNetwork] = useState<string | null>(null)

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY)
      if (!raw) return
      const saved = JSON.parse(raw) as { address?: string; mode?: WalletMode; network?: string }
      if (saved.mode === 'demo' && saved.address) {
        setAddress(saved.address)
        setMode('demo')
        setStatus('connected')
        setNetwork('testnet')
      }
    } catch {
      /* ignore corrupt storage */
    }
  }, [])

  const persist = useCallback((next: { address: string; mode: WalletMode; network: string } | null) => {
    try {
      if (next) window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
      else window.localStorage.removeItem(STORAGE_KEY)
    } catch {
      /* storage may be unavailable */
    }
  }, [])

  const connect = useCallback(async () => {
    setStatus('connecting')
    try {
      const { StellarWalletsKit } = await import('@creit.tech/stellar-wallets-kit/sdk')
      const { defaultModules } = await import('@creit.tech/stellar-wallets-kit/modules/utils')
      const { Networks } = await import('@creit.tech/stellar-wallets-kit/types')
      StellarWalletsKit.init({ modules: defaultModules(), network: Networks.TESTNET })
      const { address: walletAddress } = await StellarWalletsKit.authModal()
      const net = await StellarWalletsKit.getNetwork()
      setAddress(walletAddress)
      setMode('wallet')
      setNetwork(net?.networkPassphrase === Networks.TESTNET ? 'testnet' : 'other')
      setStatus('connected')
      persist({ address: walletAddress, mode: 'wallet', network: 'testnet' })
      toast.success('Wallet connected', { description: 'Testnet · no funds at risk' })
    } catch (error) {
      setStatus('disconnected')
      const message = error instanceof Error ? error.message : 'Wallet connection failed'
      toast.error('No wallet connected', {
        description: /install|not found|undefined/i.test(message)
          ? 'No compatible wallet detected. Install Varial (formerly Freighter) or continue in demo mode.'
          : message,
      })
      throw error
    }
  }, [persist])

  const connectDemo = useCallback(
    (demoAddress = 'DEMO-BORROWER', label = 'Demo borrower') => {
      setAddress(demoAddress)
      setMode('demo')
      setNetwork('testnet')
      setStatus('connected')
      persist({ address: demoAddress, mode: 'demo', network: 'testnet' })
      toast.success(`${label} session`, {
        description: 'Demo mode: actions are simulated, nothing is signed or sent.',
      })
    },
    [persist],
  )

  const disconnect = useCallback(() => {
    setStatus('disconnected')
    setAddress(null)
    setMode(null)
    setNetwork(null)
    persist(null)
    toast('Wallet disconnected')
  }, [persist])

  const value = useMemo<WalletState>(
    () => ({ status, address, mode, network, connect, connectDemo, disconnect }),
    [status, address, mode, network, connect, connectDemo, disconnect],
  )

  return <WalletContext.Provider value={value}>{children}</WalletContext.Provider>
}

export function useWallet() {
  const ctx = useContext(WalletContext)
  if (!ctx) throw new Error('useWallet must be used inside WalletProvider')
  return ctx
}

export function shortAddress(address: string | null, size = 4) {
  if (!address) return ''
  if (address.length <= size * 2 + 3) return address
  return `${address.slice(0, size)}…${address.slice(-size)}`
}
