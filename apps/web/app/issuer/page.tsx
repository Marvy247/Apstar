import type { Metadata } from 'next'
import { AppShell } from '@/components/app-shell'
import { IssuerClient } from '@/components/issuer/issuer-client'
import { getIssuer } from '@/lib/data'

export const metadata: Metadata = { title: 'Issuer console' }
export const dynamic = 'force-dynamic'

export default function IssuerPage() {
  return (
    <AppShell>
      <IssuerClient data={getIssuer().data} />
    </AppShell>
  )
}
