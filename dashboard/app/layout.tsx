import type { Metadata, Viewport } from 'next'
import { GeistSans } from 'geist/font/sans'
import { GeistMono } from 'geist/font/mono'
import { Toaster } from 'sonner'
import { WalletProvider } from '@/components/wallet/wallet-provider'
import { ApstarQueryProvider } from '@/hooks/use-apstar'
import { assertConfig } from '@/lib/config'
import './globals.css'

export const metadata: Metadata = {
  title: {
    default: 'Apstar — Finance the Treasuries you already hold',
    template: '%s · Apstar',
  },
  description:
    'Apstar is a compliance-aware term repo desk for tokenized Treasuries on Stellar. Borrow stablecoins against the fund shares you already hold, keep the yield, and settle both legs atomically in about five seconds.',
  metadataBase: new URL('https://apstar.vercel.app'),
  openGraph: {
    type: 'website',
    title: 'Apstar — Finance the Treasuries you already hold',
    description:
      'A compliance-aware term repo desk on Stellar. Atomic delivery-versus-payment, issuer-controlled collateral, no liquidators.',
    siteName: 'Apstar',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Apstar — Finance the Treasuries you already hold',
    description: 'Term repo for tokenized Treasuries, on Stellar.',
  },
  robots: { index: true, follow: true },
}

export const viewport: Viewport = {
  themeColor: '#050b18',
  width: 'device-width',
  initialScale: 1,
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  assertConfig()
  return (
    <html lang="en" className="dark">
      <body className={`${GeistSans.variable} ${GeistMono.variable} bg-canvas font-sans text-ink antialiased`}>
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-on-primary"
        >
          Skip to content
        </a>
        <ApstarQueryProvider>
          <WalletProvider>{children}</WalletProvider>
        </ApstarQueryProvider>
        <Toaster
          theme="dark"
          position="bottom-right"
          toastOptions={{
            style: {
              background: '#0b1220',
              border: '1px solid rgba(255,255,255,0.1)',
              color: '#e6edf7',
            },
          }}
        />
      </body>
    </html>
  )
}
