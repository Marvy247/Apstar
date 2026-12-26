import { Logo } from '@/components/brand/logo'

export default function Loading() {
  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center gap-4">
      <div className="animate-pulse-soft">
        <Logo size={36} />
      </div>
      <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-faint">Reading the desk</p>
    </div>
  )
}
