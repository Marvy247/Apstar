'use client'

import { Check, Copy } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'

export function CopyButton({ value, label = 'Copy', className }: { value: string; label?: string; className?: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <button
      type="button"
      aria-label={`${label}: ${value}`}
      className={
        className ??
        'inline-flex size-7 items-center justify-center rounded-md text-faint transition-colors hover:bg-surface-2 hover:text-ink'
      }
      onClick={async (event) => {
        event.preventDefault()
        event.stopPropagation()
        try {
          await navigator.clipboard.writeText(value)
          setCopied(true)
          toast.success('Copied', { description: value.length > 24 ? `${value.slice(0, 10)}…${value.slice(-6)}` : value })
          setTimeout(() => setCopied(false), 1600)
        } catch {
          toast.error('Could not copy')
        }
      }}
    >
      {copied ? <Check className="size-3.5 text-success" /> : <Copy className="size-3.5" />}
    </button>
  )
}
