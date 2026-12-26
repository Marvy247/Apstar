import type { Metadata } from 'next'
import { AppShell } from '@/components/app-shell'
import { IssuerClient } from '@/components/issuer/issuer-client'
import { getIssuer } from '@/lib/data'

export const metadata: Metadata = { title: 'Issuer console' }
export const dynamic = 'force-dynamic'

export default async function IssuerPage() {
  const issuer = await getIssuer()
  return (
    <AppShell>
      <IssuerClient data={issuer.data} />
    </AppShell>
  )
}
