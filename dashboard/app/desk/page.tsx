import type { Metadata } from 'next'
import { AppShell } from '@/components/app-shell'
import { DeskClient } from '@/components/desk/desk-client'
import { getBook, getNav, getStats } from '@/lib/data'

export const metadata: Metadata = { title: 'Offer book' }
export const dynamic = 'force-dynamic'

export default async function DeskPage() {
  const [book, stats, nav] = await Promise.all([getBook(), getStats(), getNav()])
  return (
    <AppShell>
      <DeskClient offers={book.data} stats={stats} nav={nav.data} now={Math.floor(Date.now() / 1000)} />
    </AppShell>
  )
}
