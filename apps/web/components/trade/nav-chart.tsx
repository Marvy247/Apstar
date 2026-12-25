'use client'

import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { formatNav, formatTimestamp } from '@/lib/format'
import type { NavPoint } from '@/lib/types'

function ChartTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean
  payload?: Array<{ value?: number | string }>
  label?: number | string
}) {
  if (!active || !payload?.length) return null
  const value = Number(payload[0]?.value ?? 0)
  return (
    <div className="rounded-lg border border-line-strong bg-surface px-3 py-2 text-[11px] shadow-xl">
      <p className="text-faint">{formatTimestamp(Number(label))}</p>
      <p className="num mt-0.5 text-ink">{formatNav(BigInt(Math.round(value * 1e14)))}</p>
    </div>
  )
}

export function NavChart({ history, height = 220 }: { history: NavPoint[]; height?: number }) {
  const data = history.map((p) => ({ ts: p.ts, nav: Number(p.price) / 1e14 }))
  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
          <defs>
            <linearGradient id="nav-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#38bdf8" stopOpacity={0.3} />
              <stop offset="100%" stopColor="#38bdf8" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
          <XAxis
            dataKey="ts"
            tickFormatter={(v) => new Date(Number(v) * 1000).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'UTC' })}
            tick={{ fill: '#7a8aa0', fontSize: 10 }}
            axisLine={false}
            tickLine={false}
            minTickGap={40}
          />
          <YAxis
            domain={[0.95, 1.01]}
            tickFormatter={(v) => Number(v).toFixed(2)}
            tick={{ fill: '#7a8aa0', fontSize: 10 }}
            axisLine={false}
            tickLine={false}
            width={44}
          />
          <Tooltip content={<ChartTooltip />} cursor={{ stroke: 'rgba(56,189,248,0.25)' }} />
          <Area type="stepAfter" dataKey="nav" stroke="#38bdf8" strokeWidth={2} fill="url(#nav-fill)" dot={false} activeDot={{ r: 3, fill: '#38bdf8' }} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}
