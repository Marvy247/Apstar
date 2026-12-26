import Link from 'next/link'
import { ArrowLeft, Compass } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Logo } from '@/components/brand/logo'

export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center px-6 text-center">
      <Logo size={44} />
      <div className="mt-10 flex size-12 items-center justify-center rounded-2xl border border-line bg-surface text-muted">
        <Compass className="size-5" />
      </div>
      <p className="mt-6 text-[10px] font-semibold uppercase tracking-[0.18em] text-primary">404</p>
      <h1 className="mt-2 text-2xl font-semibold tracking-[-0.03em] text-ink">This page is not on the desk.</h1>
      <p className="mt-2 max-w-sm text-sm text-muted">The offer or repo may have been cancelled, filled, or never existed.</p>
      <div className="mt-7 flex gap-2">
        <Button asChild><Link href="/desk">Back to offers</Link></Button>
        <Button asChild variant="outline" className="border-line-strong bg-transparent"><Link href="/"><ArrowLeft className="size-4" /> Home</Link></Button>
      </div>
    </div>
  )
}
