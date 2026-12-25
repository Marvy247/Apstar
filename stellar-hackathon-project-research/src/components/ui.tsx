import type { ReactNode } from "react";

export function PageTitle({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <div className="mb-8">
      <h1 className="text-3xl font-bold tracking-tight text-white">{title}</h1>
      {subtitle ? <p className="mt-2 max-w-3xl text-slate-400">{subtitle}</p> : null}
    </div>
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div className={`rounded-xl border border-slate-800 bg-slate-900/60 p-5 ${className}`}>{children}</div>
  );
}

export function SectionTitle({ children }: { children: ReactNode }) {
  return <h2 className="mb-3 text-xl font-semibold text-white">{children}</h2>;
}

const tones: Record<string, string> = {
  amber: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  green: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  red: "bg-rose-500/15 text-rose-300 border-rose-500/30",
  blue: "bg-sky-500/15 text-sky-300 border-sky-500/30",
  slate: "bg-slate-700/40 text-slate-300 border-slate-600/40",
  violet: "bg-violet-500/15 text-violet-300 border-violet-500/30",
};

export function Badge({ children, tone = "slate" }: { children: ReactNode; tone?: keyof typeof tones }) {
  return (
    <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium ${tones[tone]}`}>
      {children}
    </span>
  );
}

export function toneForQuality(q: string): keyof typeof tones {
  if (q === "strong") return "green";
  if (q === "medium") return "amber";
  if (q === "weak") return "red";
  return "slate";
}

export function toneForThreat(t: string): keyof typeof tones {
  if (t === "direct") return "red";
  if (t === "adjacent") return "amber";
  return "slate";
}

export function toneForMaturity(m: string): keyof typeof tones {
  if (m === "mainnet") return "green";
  if (m === "testnet") return "blue";
  if (m === "preview") return "amber";
  return "red";
}

export function toneForVerdict(v: string): keyof typeof tones {
  if (v === "winner") return "amber";
  if (v === "finalist") return "green";
  if (v === "viable") return "blue";
  return "red";
}

export function Stat({ label, value, hint }: { label: string; value: string | number; hint?: string }) {
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
      <div className="text-xs uppercase tracking-wide text-slate-500">{label}</div>
      <div className="mt-1 text-2xl font-semibold text-white">{value}</div>
      {hint ? <div className="mt-1 text-xs text-slate-400">{hint}</div> : null}
    </div>
  );
}

export function KV({ k, v }: { k: string; v: ReactNode }) {
  return (
    <div className="grid grid-cols-1 gap-1 border-b border-slate-800 py-2 text-sm last:border-0 md:grid-cols-[180px_1fr]">
      <div className="font-medium text-slate-400">{k}</div>
      <div className="text-slate-200">{v}</div>
    </div>
  );
}
