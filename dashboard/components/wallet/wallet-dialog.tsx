'use client'

import { useState } from 'react'
import { AlertTriangle, ArrowRight, Globe, Loader2, ShieldCheck, Wallet } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { useWallet } from './wallet-provider'

function waitForBodyPointerEvents() {
  return new Promise<void>((resolve) => {
    const started = Date.now()
    const check = () => {
      if (document.body.style.pointerEvents !== 'none' || Date.now() - started > 1000) resolve()
      else requestAnimationFrame(check)
    }
    requestAnimationFrame(check)
  })
}

export function WalletDialog({ children }: { children: React.ReactNode }) {
  const { connect, connectDemo } = useWallet()
  const [open, setOpen] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function connectWallet() {
    setPending(true)
    setError(null)
    // Close our dialog first. While a modal Radix dialog is open it sets
    // `pointer-events: none` on <body>, and the wallet picker is appended to
    // <body>, so it would inherit that and ignore every click.
    setOpen(false)
    try {
      await waitForBodyPointerEvents()
      await connect()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not connect. Install Varial (formerly Freighter) and try again.')
      setOpen(true)
    } finally {
      setPending(false)
    }
  }

  function demo(role: 'borrower' | 'lender') {
    connectDemo(role === 'borrower' ? 'DEMO-BORROWER' : 'DEMO-LENDER', role === 'borrower' ? 'Demo borrower' : 'Demo lender')
    setOpen(false)
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="max-w-md border-line-strong bg-surface p-0 sm:rounded-2xl">
        <DialogHeader className="border-b border-line px-6 pb-4 pt-6">
          <DialogTitle className="flex items-center gap-2 text-base">
            <Wallet className="size-4 text-primary" /> Connect to Apstar
          </DialogTitle>
          <DialogDescription className="text-xs leading-relaxed text-muted">
            The desk is non-custodial: your wallet signs every transaction. Apstar never holds a key that can move your
            funds.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 px-6 py-5">
          <button
            onClick={connectWallet}
            disabled={pending}
            className="group flex w-full items-center gap-3 rounded-xl border border-line-strong bg-surface-2/60 p-3.5 text-left transition-colors hover:border-primary/40 hover:bg-surface-2 disabled:opacity-60"
          >
            <span className="flex size-9 items-center justify-center rounded-lg border border-line bg-surface text-primary">
              {pending ? <Loader2 className="size-4 animate-spin" /> : <Globe className="size-4" />}
            </span>
            <span className="flex-1">
              <span className="block text-sm font-medium text-ink">Browser wallet</span>
              <span className="block text-[11px] text-muted">Varial (formerly Freighter) · xBull · Ledger</span>
            </span>
            <ArrowRight className="size-4 text-faint transition-transform group-hover:translate-x-0.5" />
          </button>

          <div className="relative py-1 text-center">
            <span className="relative z-10 bg-surface px-2 text-[10px] uppercase tracking-[0.16em] text-faint">or explore</span>
            <span className="absolute inset-x-0 top-1/2 h-px bg-line" />
          </div>

          <Button variant="outline" className="h-10 w-full justify-start gap-2 border-line bg-transparent text-sm" onClick={() => demo('borrower')}>
            <ShieldCheck className="size-4 text-accent" /> Continue as demo borrower
          </Button>
          <Button variant="ghost" className="h-9 w-full justify-start gap-2 text-xs text-muted" onClick={() => demo('lender')}>
            Continue as demo lender
          </Button>

          {error ? (
            <p className="flex items-start gap-2 rounded-lg border border-danger/25 bg-danger/[0.06] p-3 text-[11px] leading-relaxed text-danger">
              <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
              {error}
            </p>
          ) : null}

          <p className="pt-1 text-[10px] leading-relaxed text-faint">
            Demo sessions can browse and preview transactions, but nothing is signed or sent. Testnet only — no real
            funds, no real USDC.
          </p>
        </div>
      </DialogContent>
    </Dialog>
  )
}
