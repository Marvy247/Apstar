'use client'

import { AlertTriangle } from 'lucide-react'
import { Button } from '@/components/ui/button'

export default function Error({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center px-6 text-center">
      <div className="flex size-12 items-center justify-center rounded-2xl border border-danger/25 bg-danger/[0.06] text-danger">
        <AlertTriangle className="size-5" />
      </div>
      <h1 className="mt-6 text-xl font-semibold text-ink">Something failed on this screen</h1>
      <p className="mt-2 max-w-sm text-sm text-muted">
        No transaction was sent. If this keeps happening, the RPC or indexer may be degraded — check the health endpoint.
      </p>
      <div className="mt-6 flex gap-2">
        <Button onClick={reset}>Try again</Button>
        <Button asChild variant="outline" className="border-line-strong bg-transparent">
          <a href="/api/health" target="_blank" rel="noreferrer">View health</a>
        </Button>
      </div>
    </div>
  )
}
