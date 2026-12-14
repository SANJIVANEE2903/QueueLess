import type { ReactNode } from 'react'
import type { QueueStatus, TokenStatus } from '../../types/api'

export function BrandMark({ className = '' }: { className?: string }) {
  return (
    <div className={`inline-flex items-center gap-2.5 ${className}`}>
      <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-forest-600 text-cream-50 font-display text-lg font-semibold shadow-subtle">
        Q
      </span>
      <span className="font-display text-xl tracking-tight text-charcoal-900">QueueLess</span>
    </div>
  )
}

export function Card({
  children,
  className = '',
}: {
  children: ReactNode
  className?: string
}) {
  return (
    <div
      className={`bg-white border border-charcoal-100 rounded-2xl shadow-subtle ${className}`}
    >
      {children}
    </div>
  )
}

const TOKEN_STYLES: Record<TokenStatus, string> = {
  waiting: 'bg-cream-100 text-charcoal-700 border-cream-300',
  called: 'bg-amber-50 text-amber-800 border-amber-200',
  serving: 'bg-forest-50 text-forest-700 border-forest-200',
  completed: 'bg-charcoal-50 text-charcoal-600 border-charcoal-200',
  cancelled: 'bg-rose-50 text-rose-700 border-rose-200',
  skipped: 'bg-orange-50 text-orange-700 border-orange-200',
}

export function TokenStatusPill({ status }: { status: TokenStatus }) {
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border capitalize ${TOKEN_STYLES[status]}`}
    >
      {status}
    </span>
  )
}

const QUEUE_STYLES: Record<QueueStatus, string> = {
  active: 'bg-forest-50 text-forest-700 border-forest-200',
  paused: 'bg-amber-50 text-amber-800 border-amber-200',
  closed: 'bg-charcoal-100 text-charcoal-600 border-charcoal-200',
}

export function QueueStatusPill({ status }: { status: QueueStatus }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border capitalize ${QUEUE_STYLES[status]}`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${
          status === 'active'
            ? 'bg-forest-500'
            : status === 'paused'
            ? 'bg-amber-500'
            : 'bg-charcoal-400'
        }`}
      />
      {status}
    </span>
  )
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: ReactNode
  title: string
  description: string
  action?: ReactNode
}) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-12 px-6 border border-dashed border-charcoal-200 rounded-2xl bg-cream-50/50">
      <div className="h-11 w-11 rounded-xl bg-cream-100 text-forest-600 flex items-center justify-center mb-3">
        {icon}
      </div>
      <h3 className="text-sm font-semibold text-charcoal-900">{title}</h3>
      <p className="mt-1 text-sm text-charcoal-500 max-w-sm">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

export function SkeletonBlock({ className = 'h-24 w-full' }: { className?: string }) {
  return <div className={`animate-pulse rounded-xl bg-cream-200/70 ${className}`} />
}
