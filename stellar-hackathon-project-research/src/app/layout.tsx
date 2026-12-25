import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "Full Orbit Research Command Center",
  description:
    "Research, competitive intelligence, idea scoring and MVP specification for Stellar Hacks: Full Orbit.",
};

const nav = [
  { href: "/", label: "Overview" },
  { href: "/ecosystem", label: "Ecosystem" },
  { href: "/competition", label: "Competition" },
  { href: "/ideas", label: "15 Ideas" },
  { href: "/winner", label: "Winner: Apogee Repo" },
  { href: "/plan", label: "Execution Plan" },
  { href: "/sources", label: "Sources" },
];

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-950 text-slate-100 antialiased">
        <header className="sticky top-0 z-20 border-b border-slate-800 bg-slate-950/90 backdrop-blur">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
            <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight">
              <span className="inline-block h-2.5 w-2.5 rounded-full bg-amber-400 shadow-[0_0_12px_2px_rgba(251,191,36,0.6)]" />
              <span>Full Orbit · Research Command Center</span>
            </Link>
            <nav className="flex flex-wrap gap-1 text-sm">
              {nav.map((n) => (
                <Link
                  key={n.href}
                  href={n.href}
                  className="rounded-md px-3 py-1.5 text-slate-300 transition hover:bg-slate-800 hover:text-white"
                >
                  {n.label}
                </Link>
              ))}
            </nav>
            <span className="ml-auto hidden text-xs text-slate-500 md:inline">
              Deadline: Dec 29 2026 · 20:00 UTC
            </span>
          </div>
        </header>
        <main className="mx-auto max-w-7xl px-4 py-8">{children}</main>
        <footer className="border-t border-slate-800 py-6 text-center text-xs text-slate-500">
          Compiled from live web research on 2026-12-25. Testnet-first design; nothing here is financial advice.
        </footer>
      </body>
    </html>
  );
}
