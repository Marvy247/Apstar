import type { Metadata } from 'next'
import { AppShell } from '@/components/app-shell'
import { DeskClient } from '@/components/desk/desk-client'
import { getBook, getNav, getStats } from '@/lib/data'

export const metadata: Metadata = { title: 'Offer book' }
export const dynamic = 'force-dynamic'

export default function DeskPage() {
  return (
    <AppShell>
      <DeskClient offers={getBook().data} stats={getStats()} nav={getNav().data} now={Math.floor(Date.now() / 1000)} />
    </AppShell>
  )
}
