import type { Metadata } from 'next'
import { AppShell } from '@/components/app-shell'
import { BlotterClient } from '@/components/blotter/blotter-client'
import { getTradeRows } from '@/lib/data'

export const metadata: Metadata = { title: 'Blotter' }
export const dynamic = 'force-dynamic'

export default async function BlotterPage() {
  const rows = await getTradeRows()
  return (
    <AppShell>
      <BlotterClient rows={rows} now={Math.floor(Date.now() / 1000)} />
    </AppShell>
  )
}
