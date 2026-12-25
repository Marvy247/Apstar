import type { Metadata } from 'next'
import { AppShell } from '@/components/app-shell'
import { BlotterClient } from '@/components/blotter/blotter-client'
import { getTradeRows } from '@/lib/data'

export const metadata: Metadata = { title: 'Blotter' }
export const dynamic = 'force-dynamic'

export default function BlotterPage() {
  return (
    <AppShell>
      <BlotterClient rows={getTradeRows()} now={Math.floor(Date.now() / 1000)} />
    </AppShell>
  )
}
