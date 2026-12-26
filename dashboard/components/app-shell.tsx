'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useState } from 'react'
import {
  ArrowUpRight,
  BookOpen,
  Building2,
  ChartLine,
  FileCheck2,
  LayoutGrid,
  Menu,
  ReceiptText,
  ShieldCheck,
  X,
} from 'lucide-react'
import { Logo, LogoMark } from '@/components/brand/logo'
import { useDataSource } from '@/components/runtime-config'
import { WalletButton } from '@/components/wallet/wallet-button'
import { SITE } from '@/lib/site'
import { cn } from '@/lib/utils'

const nav = [
  {
    group: 'Desk',
    items: [
      { href: '/desk', label: 'Offer book', icon: LayoutGrid },
      { href: '/blotter', label: 'Blotter', icon: ReceiptText },
    ],
  },
  {
    group: 'Protocol',
    items: [
      { href: '/issuer', label: 'Issuer console', icon: Building2 },
      { href: '/transparency', label: 'Transparency', icon: ChartLine },
      { href: '/verify', label: 'Verify', icon: FileCheck2 },
    ],
  },
] as const

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const dataSource = useDataSource()
  const [mobileOpen, setMobileOpen] = useState(false)

  const navContent = (
    <>
      <div className="flex items-center justify-between px-4 pt-5">
        <Link href="/" aria-label="Apstar home">
          <Logo size={38} />
        </Link>
        <button
          className="rounded-md p-1.5 text-muted hover:bg-surface-2 lg:hidden"
          onClick={() => setMobileOpen(false)}
          aria-label="Close navigation"
        >
          <X className="size-4" />
        </button>
      </div>

      <nav className="mt-7 flex-1 space-y-6 px-3">
        {nav.map((section) => (
          <div key={section.group}>
            <p className="px-3 pb-2 text-[9px] font-semibold uppercase tracking-[0.18em] text-faint">{section.group}</p>
            <ul className="space-y-0.5">
              {section.items.map((item) => {
                const active = pathname === item.href || (item.href !== '/desk' && pathname.startsWith(item.href))
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={() => setMobileOpen(false)}
                      className={cn(
                        'group flex items-center gap-2.5 rounded-lg border border-transparent px-3 py-2 text-[13px] transition-colors',
                        active
                          ? 'border-line bg-surface-2 text-ink'
                          : 'text-muted hover:bg-surface-2/60 hover:text-ink',
                      )}
                    >
                      <item.icon className={cn('size-4', active ? 'text-primary' : 'text-faint group-hover:text-muted')} />
                      {item.label}
                      {active ? <span className="ml-auto size-1.5 rounded-full bg-primary" /> : null}
                    </Link>
                  </li>
                )
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="space-y-3 px-3 pb-4">
        <div className="rounded-xl border border-line bg-surface-2/50 p-3.5">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">
              <span className="size-1.5 rounded-full bg-success" />
              {SITE.networkLabel}
            </span>
            <span className="text-[9px] text-faint">{SITE.protocol}</span>
          </div>
          <p className="mt-2 text-[11px] leading-relaxed text-faint">
            Testnet demo. Contracts unaudited. TBILL and TUSDC are demo instruments.
          </p>
        </div>
        <a
          href={`${SITE.repoUrl}#readme`}
          target="_blank"
          rel="noreferrer"
          className="flex items-center justify-between rounded-lg px-3 py-2 text-[11px] text-muted transition-colors hover:bg-surface-2 hover:text-ink"
        >
          <span className="flex items-center gap-2">
            <BookOpen className="size-3.5" /> Docs & evidence
          </span>
          <ArrowUpRight className="size-3" />
        </a>
      </div>
    </>
  )

  return (
    <div className="min-h-dvh bg-canvas">
      {dataSource === 'fixture' ? (
        <div className="relative z-40 border-b border-accent/20 bg-accent/[0.06]">
          <div className="mx-auto flex max-w-[1500px] items-center justify-center gap-2 px-4 py-1.5 text-center text-[10px] text-accent/90">
            <ShieldCheck className="size-3" />
            Fixture data — connect a database (DATABASE_URL) to read live chain state. Nothing on this page is a chain claim.
          </div>
        </div>
      ) : null}

      <div className="mx-auto flex max-w-[1500px]">
        <aside className="sticky top-0 hidden h-dvh w-[240px] shrink-0 flex-col border-r border-line bg-surface/40 lg:flex">
          {navContent}
        </aside>

        {mobileOpen ? (
          <div className="fixed inset-0 z-50 lg:hidden">
            <button className="absolute inset-0 bg-canvas/80 backdrop-blur-sm" onClick={() => setMobileOpen(false)} aria-label="Close menu" />
            <aside className="relative flex h-full w-[280px] flex-col border-r border-line bg-surface">{navContent}</aside>
          </div>
        ) : null}

        <div className="min-w-0 flex-1">
          <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-line bg-canvas/85 px-4 backdrop-blur-md md:px-7">
            <div className="flex items-center gap-3">
              <button className="rounded-md p-1.5 text-muted hover:bg-surface-2 lg:hidden" onClick={() => setMobileOpen(true)} aria-label="Open navigation">
                <Menu className="size-5" />
              </button>
              <Link href="/" className="lg:hidden" aria-label="Apstar home">
                <LogoMark size={28} />
              </Link>
              <div className="hidden items-center gap-2 text-[11px] text-faint md:flex">
                <span className="font-medium text-muted">Apstar</span>
                <span>/</span>
                <span className="capitalize">{sectionLabel(pathname)}</span>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="hidden items-center gap-1.5 rounded-full border border-line bg-surface px-2.5 py-1 text-[10px] text-muted sm:flex">
                <span className="size-1.5 rounded-full bg-success" />
                {SITE.networkLabel}
              </span>
              <WalletButton />
            </div>
          </header>

          <main id="main" className="px-4 pb-16 pt-6 md:px-7 md:pt-8">
            {children}
          </main>

          <footer className="border-t border-line px-4 py-6 md:px-7">
            <div className="flex flex-col gap-2 text-[10px] text-faint sm:flex-row sm:items-center sm:justify-between">
              <span>Apstar · compliance-aware term repo on Stellar · testnet demo</span>
              <span className="flex items-center gap-3">
                <Link href="/verify" className="hover:text-muted">Evidence</Link>
                <a href={SITE.repoUrl} target="_blank" rel="noreferrer" className="hover:text-muted">GitHub</a>
                <span>Unaudited</span>
              </span>
            </div>
          </footer>
        </div>
      </div>
    </div>
  )
}

function sectionLabel(pathname: string) {
  if (pathname.startsWith('/trades')) return 'Trade'
  if (pathname.startsWith('/desk')) return 'Offer book'
  if (pathname.startsWith('/blotter')) return 'Blotter'
  if (pathname.startsWith('/issuer')) return 'Issuer console'
  if (pathname.startsWith('/transparency')) return 'Transparency'
  if (pathname.startsWith('/verify')) return 'Verify'
  return 'Apstar'
}
