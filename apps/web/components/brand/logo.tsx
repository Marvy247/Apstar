import { cn } from '@/lib/utils'

export function LogoMark({ size = 36, className }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn('shrink-0', className)}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="apstar-arc" x1="8" y1="8" x2="56" y2="56" gradientUnits="userSpaceOnUse">
          <stop stopColor="#7DD3FC" />
          <stop offset="0.55" stopColor="#38BDF8" />
          <stop offset="1" stopColor="#0EA5E9" />
        </linearGradient>
        <linearGradient id="apstar-star" x1="32" y1="12" x2="32" y2="52" gradientUnits="userSpaceOnUse">
          <stop stopColor="#E6EDF7" />
          <stop offset="1" stopColor="#7DD3FC" />
        </linearGradient>
      </defs>
      <rect x="1" y="1" width="62" height="62" rx="18" fill="#0B1220" stroke="rgba(255,255,255,0.10)" />
      <circle cx="32" cy="32" r="19.5" stroke="url(#apstar-arc)" strokeWidth="1.6" strokeOpacity="0.55" />
      <path
        d="M13.5 39.5c6.5 8.4 18.4 10.6 28 4.8 8.1-4.9 11.4-13.2 9.4-20.6"
        stroke="url(#apstar-arc)"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <path
        d="M32 14.5c1.5 7.4 4.4 11.2 11.3 13.1-6.9 1.9-9.8 5.7-11.3 13.1-1.5-7.4-4.4-11.2-11.3-13.1 6.9-1.9 9.8-5.7 11.3-13.1Z"
        fill="url(#apstar-star)"
      />
      <circle cx="49.2" cy="20.6" r="2.1" fill="#FBBF24" />
    </svg>
  )
}

export function Logo({ size = 36, withWordmark = true, className }: { size?: number; withWordmark?: boolean; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <LogoMark size={size} />
      {withWordmark ? (
        <span className="flex flex-col leading-none">
          <span className="text-[17px] font-semibold tracking-[-0.03em] text-ink">Apstar</span>
          <span className="mt-1 text-[9px] font-medium uppercase tracking-[0.18em] text-faint">Term repo desk</span>
        </span>
      ) : null}
    </span>
  )
}
