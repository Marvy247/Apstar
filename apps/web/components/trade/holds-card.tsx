'use client'

import { LockKeyhole, Unlock } from 'lucide-react'
import { toast } from 'sonner'
import { Amount } from '@/components/common/amount'
import { Chip } from '@/components/common/badges'
import { Button } from '@/components/ui/button'
import { useWallet } from '@/components/wallet/wallet-provider'
import { formatAddress, formatDuration } from '@/lib/format'
import { useNow } from '@/hooks/use-now'
import type { Hold } from '@/lib/types'

export function HoldsCard({ holds, tradeId }: { holds: Hold[]; tradeId: number }) {
  const { status } = useWallet()
  const now = useNow()
  if (holds.length === 0) return null
  return (
    <div className="surface-card overflow-hidden">
      <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
        <div className="flex items-center gap-2">
          <LockKeyhole className="size-4 text-accent" />
          <h2 className="text-[12px] font-semibold text-ink">Compliance holds</h2>
        </div>
        <Chip tone="warning">{holds.length} pending</Chip>
      </div>
      <div className="divide-y divide-line">
        {holds.map((hold) => {
          const remaining = now === null ? null : Math.max(0, hold.since + hold.timeoutSecs - now)
          return (
            <div key={hold.index} className="px-5 py-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-[12px] font-medium text-ink">
                    Hold #{hold.index} · {hold.beneficiaryLabel}
                  </p>
                  <p className="mt-0.5 text-[10px] text-faint">{hold.reason}</p>
                </div>
                <p className="num text-[13px] text-ink"><Amount value={hold.amount} symbol="TBILL" /></p>
              </div>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-[10px] text-faint">
                  <span>beneficiary {formatAddress(hold.beneficiary)}</span>
                  <span>·</span>
                  <span>fallback {formatAddress(hold.fallback)}</span>
                  <span>·</span>
                  <span>timeout {remaining === null ? '—' : `in ${formatDuration(remaining)}`}</span>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  className="h-7 gap-1.5 border-line-strong bg-transparent text-[11px]"
                  onClick={() =>
                    toast.success(status === 'connected' ? 'Release prepared' : 'Connect to release', {
                      description:
                        status === 'connected'
                          ? `Hold #${hold.index} releases to ${hold.beneficiaryLabel} once authorization is restored.`
                          : 'Anyone may release a hold; connect a wallet to simulate it.',
                    })
                  }
                >
                  <Unlock className="size-3" /> Release hold
                </Button>
              </div>
            </div>
          )
        })}
      </div>
      <p className="border-t border-line bg-surface-2/30 px-5 py-3 text-[10px] leading-relaxed text-faint">
        A hold is not a freeze. The amount goes to the beneficiary as soon as the issuer re-authorizes them, or to the
        recorded fallback after the timeout. Release is permissionless.
      </p>
    </div>
  )
}
