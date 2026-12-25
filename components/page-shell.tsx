import type React from "react"
import { Navigation } from "@/components/nav"

/** Shared page frame: background, navigation and a centred, padded column. */
export function PageShell({
  children,
  width = "max-w-6xl",
}: {
  children: React.ReactNode
  width?: string
}) {
  return (
    <div className="page-bg pb-16">
      <Navigation />
      <main className={`${width} mx-auto px-4 sm:px-6 py-8 sm:py-12`}>{children}</main>
    </div>
  )
}

export function PageHeader({
  title,
  subtitle,
  action,
}: {
  title: string
  subtitle?: React.ReactNode
  action?: React.ReactNode
}) {
  return (
    <div className="fade-up flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 mb-8">
      <div>
        <h1 className="text-3xl sm:text-4xl font-bold text-zinc-50 tracking-tight">{title}</h1>
        {subtitle && <p className="text-zinc-400 mt-2">{subtitle}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  )
}

export function ProgressBar({ value, className = "h-2" }: { value: number; className?: string }) {
  const pct = Math.max(0, Math.min(100, value))
  return (
    <div
      className={`w-full bg-zinc-800/70 rounded-full overflow-hidden ${className}`}
      role="progressbar"
      aria-valuenow={pct}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div
        className="h-full rounded-full bg-gradient-to-r from-blue-500 to-blue-400 transition-[width] duration-700 ease-out"
        style={{ width: `${pct}%` }}
      />
    </div>
  )
}

export function Spinner({ className = "w-4 h-4" }: { className?: string }) {
  return <span className={`${className} inline-block border-2 border-current/30 border-t-current rounded-full animate-spin`} />
}
