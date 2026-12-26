'use client'

import { ChevronDown, LogOut, Wallet } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { CopyButton } from '@/components/common/copy-button'
import { useWallet } from './wallet-provider'
import { WalletDialog } from './wallet-dialog'
import { cn } from '@/lib/utils'

export function WalletButton({ className }: { className?: string }) {
  const { status, address, mode, disconnect } = useWallet()
  const connected = status === 'connected' && address

  if (!connected) {
    return (
      <div className={cn('flex items-center gap-2', className)}>
        <WalletDialog>
          <Button size="sm" className="h-9 gap-2 px-3.5">
            <Wallet className="size-4" />
            <span className="hidden sm:inline">Connect wallet</span>
            <span className="sm:hidden">Connect</span>
          </Button>
        </WalletDialog>
      </div>
    )
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" className={cn('h-9 gap-2 border-line-strong bg-surface px-2.5', className)}>
          <span className="flex size-5 items-center justify-center rounded-full bg-gradient-to-br from-primary to-info text-[9px] font-bold text-on-primary">
            {address.slice(0, 1)}
          </span>
          <span className="num text-xs">{address.length > 18 ? `${address.slice(0, 6)}…${address.slice(-4)}` : address}</span>
          <ChevronDown className="size-3.5 text-faint" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60 border-line-strong bg-surface">
        <DropdownMenuLabel className="flex items-center justify-between text-[10px] uppercase tracking-[0.14em] text-faint">
          Connected
          <span className={cn('rounded px-1.5 py-0.5 text-[9px] font-semibold normal-case tracking-normal', mode === 'demo' ? 'bg-accent/15 text-accent' : 'bg-success/15 text-success')}>
            {mode === 'demo' ? 'Demo session' : 'Wallet'}
          </span>
        </DropdownMenuLabel>
        <div className="flex items-center justify-between gap-2 px-2 pb-2">
          <span className="num truncate text-xs text-muted">{address}</span>
          <CopyButton value={address} />
        </div>
        <DropdownMenuSeparator className="bg-line" />
        <DropdownMenuItem className="text-muted">
          <span className="size-1.5 rounded-full bg-success" /> Testnet · Stellar
        </DropdownMenuItem>
        <DropdownMenuSeparator className="bg-line" />
        <DropdownMenuItem onClick={disconnect} className="text-danger focus:text-danger">
          <LogOut className="size-3.5" /> Disconnect
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
