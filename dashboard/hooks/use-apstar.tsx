'use client'

import { QueryClient, QueryClientProvider, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback, useState } from 'react'
import { toast } from 'sonner'
import { useDataSource } from '@/components/runtime-config'
import { useWallet } from '@/components/wallet/wallet-provider'
import { assembleDeskAction, assembleIssuerAction, type DeskAction, type IssuerAction } from '@/lib/chain/actions'
import { initialTxState, mapTxError, runTransaction, txReducer, type TxState } from '@/lib/chain/tx'

let browserClient: QueryClient | null = null

export function getQueryClient(): QueryClient {
  if (!browserClient) {
    browserClient = new QueryClient({
      defaultOptions: { queries: { staleTime: 2_000, refetchOnWindowFocus: false, retry: 1 } },
    })
  }
  return browserClient
}

export function ApstarQueryProvider({ children }: { children: React.ReactNode }) {
  return <QueryClientProvider client={getQueryClient()}>{children}</QueryClientProvider>
}

async function fetchJson<T>(url: string): Promise<T> {
  const res = await fetch(url, { headers: { accept: 'application/json' } })
  const body = (await res.json().catch(() => null)) as T | null
  if (!res.ok) {
    const message =
      body && typeof body === 'object' && 'error' in body
        ? String((body as { error: { message?: string } }).error?.message ?? 'Request failed')
        : `Request failed (${res.status})`
    throw new Error(message)
  }
  return body as T
}

export const queryKeys = {
  book: (params = '') => ['book', params] as const,
  trades: (params = '') => ['trades', params] as const,
  trade: (id: string | number) => ['trade', String(id)] as const,
  nav: (asset = 'TBILL') => ['nav', asset] as const,
  stats: ['stats'] as const,
  verify: ['verify'] as const,
  health: ['health'] as const,
}

export function useBook(params = '') {
  return useQuery({ queryKey: queryKeys.book(params), queryFn: () => fetchJson(`/api/book${params}`), refetchInterval: 5_000 })
}

export function useTrades(params = '') {
  return useQuery({ queryKey: queryKeys.trades(params), queryFn: () => fetchJson(`/api/trades${params}`), refetchInterval: 5_000 })
}

export function useTrade(id: string | number | null) {
  return useQuery({
    queryKey: queryKeys.trade(id ?? 'none'),
    queryFn: () => fetchJson(`/api/trades/${id}`),
    enabled: id !== null,
    refetchInterval: 3_000,
  })
}

export function useNav(asset = 'TBILL') {
  return useQuery({ queryKey: queryKeys.nav(asset), queryFn: () => fetchJson(`/api/nav?asset=${asset}`), refetchInterval: 15_000 })
}

export function useStats() {
  return useQuery({ queryKey: queryKeys.stats, queryFn: () => fetchJson('/api/stats'), refetchInterval: 10_000 })
}

export function useVerify() {
  return useQuery({ queryKey: queryKeys.verify, queryFn: () => fetchJson('/api/verify'), refetchInterval: 30_000 })
}

export function useHealth() {
  return useQuery({
    queryKey: queryKeys.health,
    queryFn: async () => {
      const res = await fetch('/api/health')
      const body = await res.json()
      return body
    },
    refetchInterval: 15_000,
  })
}

function explorerLink(hash: string) {
  return `https://stellar.expert/explorer/testnet/tx/${hash}`
}

/** Invalidate every read model after a confirmed action (AP-043). */
export function useInvalidateDesk() {
  const qc = useQueryClient()
  const dataSource = useDataSource()
  return useCallback(async () => {
    // Pull the new event into Postgres before refetching the read APIs.
    if (dataSource === 'chain') {
      try {
        await fetch('/api/indexer/sync', { method: 'POST' })
      } catch {
        // The read model still refreshes on the next indexer tick.
      }
    }
    await Promise.all([
      qc.invalidateQueries({ queryKey: ['book'] }),
      qc.invalidateQueries({ queryKey: ['trades'] }),
      qc.invalidateQueries({ queryKey: ['trade'] }),
      qc.invalidateQueries({ queryKey: ['stats'] }),
      qc.invalidateQueries({ queryKey: ['nav'] }),
    ])
  }, [qc, dataSource])
}

export interface ActionCallbacks {
  onSuccess?: (hash: string | null) => void | Promise<void>
  label?: string
}

/**
 * Wallet-connected transaction hook. Demo mode never calls this.
 */
export function useDeskAction() {
  const { status, mode, address, network, signTransaction } = useWallet()
  const invalidate = useInvalidateDesk()
  const [tx, setTx] = useState<TxState>(initialTxState)

  const mutation = useMutation({
    mutationFn: async ({ action, label }: { action: DeskAction; label: string }) => {
      const toastId = toast.loading(`${label}: preparing transaction…`)
      try {
        if (status !== 'connected' || !address) throw new Error('Connect a wallet first.')
        if (mode !== 'wallet') throw new Error('Demo mode cannot sign transactions.')
        if (network !== 'testnet') throw new Error('Switch your wallet to Stellar testnet to sign this transaction.')
        setTx(txReducer(tx, { type: 'start' }))
        const assembled = await assembleDeskAction(action, address)
        const outcome = await runTransaction(
          assembled,
          { address, signTransaction, actionKind: action.kind },
          (next) => {
            setTx(next)
            if (next.message) toast.loading(`${label}: ${next.message}`, { id: toastId })
          },
        )
        toast.dismiss(toastId)
        if (outcome.state.stage === 'pending') {
          toast(`${label} is still pending`, {
            description: outcome.hash ? `Track it: ${explorerLink(outcome.hash)}` : 'Refresh in a moment.',
          })
          return { label, ok: false as const, pending: true as const }
        }
        if (outcome.state.stage !== 'success') {
          toast.error(`${label} failed`, { description: outcome.state.error ?? 'Unknown error' })
          return { label, ok: false as const, pending: false as const }
        }
        await invalidate()
        toast.success(`${label} confirmed`, {
          description: outcome.hash ? explorerLink(outcome.hash) : undefined,
          action: outcome.hash ? { label: 'Explorer', onClick: () => window.open(explorerLink(outcome.hash!), '_blank') } : undefined,
        })
        return { label, ok: true as const, pending: false as const, hash: outcome.hash }
      } catch (err) {
        toast.dismiss(toastId)
        const message = mapTxError(err, action.kind)
        setTx((prev) => txReducer(prev, { type: 'failed', error: message }))
        toast.error(`${label} failed`, { description: message })
        return { label, ok: false as const, pending: false as const }
      }
    },
  })

  return { ...mutation, tx, resetTx: () => setTx(initialTxState) }
}

export function useIssuerAction() {
  const { status, mode, address, network, signTransaction } = useWallet()
  const invalidate = useInvalidateDesk()
  const [tx, setTx] = useState<TxState>(initialTxState)

  const mutation = useMutation({
    mutationFn: async ({ action, label }: { action: IssuerAction; label: string }) => {
      const toastId = toast.loading(`${label}: preparing transaction…`)
      try {
        if (status !== 'connected' || !address) throw new Error('Connect a wallet first.')
        if (mode !== 'wallet') throw new Error('Demo mode cannot sign transactions.')
        if (network !== 'testnet') throw new Error('Switch your wallet to Stellar testnet to sign this transaction.')
        setTx(txReducer(tx, { type: 'start' }))
        const assembled = await assembleIssuerAction(action, address)
        const outcome = await runTransaction(
          assembled,
          { address, signTransaction, actionKind: action.kind },
          (next) => {
            setTx(next)
            if (next.message) toast.loading(`${label}: ${next.message}`, { id: toastId })
          },
        )
        toast.dismiss(toastId)
        if (outcome.state.stage !== 'success') {
          toast.error(`${label} failed`, { description: outcome.state.error ?? outcome.state.message ?? 'Unknown error' })
          return { label, ok: false as const, hash: outcome.hash }
        }
        await invalidate()
        toast.success(`${label} confirmed`, { description: outcome.hash ? explorerLink(outcome.hash) : undefined })
        return { label, ok: true as const, hash: outcome.hash }
      } catch (err) {
        toast.dismiss(toastId)
        const message = mapTxError(err, action.kind)
        setTx((prev) => txReducer(prev, { type: 'failed', error: message }))
        toast.error(`${label} failed`, { description: message })
        return { label, ok: false as const, hash: null }
      }
    },
  })

  return { ...mutation, tx, resetTx: () => setTx(initialTxState) }
}
