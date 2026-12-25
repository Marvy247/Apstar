'use client'

import { Suspense } from 'react'

import { DashboardLayout } from '@/components/dashboard-layout'
import { DashboardOverview } from '@/components/dashboard-overview'
import { Logo } from '@/components/Logo'

export default function DashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-dashboard">
          <div className="animate-pulse text-slate-500">Loading dashboard…</div>
        </div>
      }
    >
      <DashboardLayout
        brandName="YourBrand"
        logo={<Logo size={36} />}
        userName="User"
        userEmail="user@example.com"
      >
        <DashboardOverview />
      </DashboardLayout>
    </Suspense>
  )
}
