'use client'

import { useState } from 'react'
import { CheckCircle2, Loader2, RefreshCw, ShieldAlert } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'

interface VerifySummaryPayload {
  data: { summary: { total: number; ok: number; failed: number } }
}

export function RecheckButton() {
  const [pending, setPending] = useState(false)
  return (
    <Button
      variant="outline"
      className="h-9 gap-2 border-line-strong bg-transparent"
      disabled={pending}
      onClick={async () => {
        setPending(true)
        try {
          const res = await fetch('/api/verify', { cache: 'no-store' })
          const json = (await res.json()) as VerifySummaryPayload
          const { total, ok, failed } = json.data.summary
          if (total === 0) {
            toast('Nothing to verify yet', { description: 'Deploy the contracts and publish evidence, then re-run.' })
          } else if (failed === 0) {
            toast.success(`${ok}/${total} checks passed`, { description: 'Every evidence hash re-read from RPC.' })
          } else {
            toast.error('Verification failed', { description: `${ok}/${total} checks passed, ${failed} failed. Open the rows for detail.` })
          }
        } catch {
          toast.error('Verify endpoint unavailable')
        } finally {
          setPending(false)
        }
      }}
    >
      {pending ? <Loader2 className="size-3.5 animate-spin" /> : <RefreshCw className="size-3.5" />} Re-check
    </Button>
  )
}

export function VerifyNotice({ ok, verified, total }: { ok: boolean; verified: number; total: number }) {
  if (total === 0) {
    return (
      <div className="flex items-start gap-3 rounded-xl border border-accent/25 bg-accent/[0.05] p-4">
        <ShieldAlert className="mt-0.5 size-4 shrink-0 text-accent" />
        <div>
          <p className="text-[12px] font-medium text-accent">Pre-deployment</p>
          <p className="mt-1 text-[10px] leading-relaxed text-accent/80">
            No evidence has been published yet. This page never shows a green check it cannot re-derive from RPC. Once
            the testnet deployment exists, every demo hash appears here and is re-read on each visit.
          </p>
        </div>
      </div>
    )
  }
  return (
    <div className={`flex items-center gap-2 rounded-xl border p-4 ${ok ? 'border-success/25 bg-success/[0.05] text-success' : 'border-danger/25 bg-danger/[0.05] text-danger'}`}>
      <CheckCircle2 className="size-4" />
      <p className="text-[12px]">{verified}/{total} evidence checks passed</p>
    </div>
  )
}
