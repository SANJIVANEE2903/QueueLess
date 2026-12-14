import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { AlertTriangle, CheckCircle2, Clock, MapPin, Users, Wifi, WifiOff, XCircle } from 'lucide-react'
import {
  BrandMark,
  Card,
  SkeletonBlock,
  TokenStatusPill,
} from '../components/ui/Primitives'
import { useQueueWebSocket } from '../hooks/useQueueWebSocket'
import { api } from '../services/api'

export default function CustomerTrackingPage() {
  const { trackingToken = '' } = useParams()
  const queryClient = useQueryClient()
  const [leaving, setLeaving] = useState(false)

  const { connectionMode } = useQueueWebSocket({
    path: trackingToken ? `/ws/tokens/${trackingToken}` : null,
    onMessage: (msg: unknown) => {
      const payload = msg as { type?: string; token?: unknown }
      if (payload?.token) {
        queryClient.setQueryData(['tracking-token', trackingToken], payload.token)
      }
    },
  })

  const { data: token, isLoading, isError } = useQuery({
    queryKey: ['tracking-token', trackingToken],
    queryFn: () => api.getTokenTracking(trackingToken),
    enabled: Boolean(trackingToken),
    refetchInterval: connectionMode === 'live' ? 20_000 : 4_000,
  })

  const handleLeaveQueue = async () => {
    if (!trackingToken || !window.confirm('Leave this queue and cancel your token?')) return
    setLeaving(true)
    try {
      const updated = await api.leaveQueue(trackingToken)
      queryClient.setQueryData(['tracking-token', trackingToken], updated)
    } finally {
      setLeaving(false)
    }
  }

  return (
    <div className="min-h-screen bg-cream-50 flex flex-col">
      <header className="border-b border-charcoal-100 bg-cream-50/90 px-4 sm:px-8 h-16 flex items-center justify-between">
        <Link to="/">
          <BrandMark />
        </Link>
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-charcoal-500">
          {connectionMode === 'live' ? (
            <>
              <Wifi className="h-3.5 w-3.5 text-forest-600" /> Live WebSocket
            </>
          ) : (
            <>
              <WifiOff className="h-3.5 w-3.5 text-charcoal-400" /> Polling fallback
            </>
          )}
        </span>
      </header>

      <main className="flex-1 max-w-lg w-full mx-auto px-4 py-10">
        {isLoading ? (
          <SkeletonBlock className="h-96" />
        ) : isError || !token ? (
          <Card className="p-8 text-center">
            <h1 className="font-display text-2xl text-charcoal-900">Token not found</h1>
            <p className="mt-2 text-sm text-charcoal-500">
              Please check your tracking link or scan the QR code again.
            </p>
          </Card>
        ) : (
          <div className="space-y-5">
            {token.status === 'called' && (
              <div className="p-4 rounded-2xl bg-forest-600 text-cream-50 shadow-card flex items-center gap-3">
                <CheckCircle2 className="h-6 w-6 shrink-0" />
                <div>
                  <p className="font-semibold text-sm">It is your turn!</p>
                  <p className="text-xs text-forest-100">
                    Please proceed to {token.counter_name || 'your assigned counter'}.
                  </p>
                </div>
              </div>
            )}

            {token.is_long_wait && (
              <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 flex items-start gap-3">
                <AlertTriangle className="h-5 w-5 shrink-0 text-amber-600 mt-0.5" />
                <p className="text-xs leading-relaxed">
                  Wait times are currently higher than usual. Thank you for your patience—your
                  position updates automatically.
                </p>
              </div>
            )}

            <Card className="p-6 sm:p-8">
              <div className="flex items-start justify-between gap-3 pb-5 border-b border-charcoal-100">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-forest-700">
                    {token.business_name}
                  </p>
                  <h1 className="mt-0.5 text-base font-semibold text-charcoal-900">
                    {token.queue_name}
                  </h1>
                  {token.business_address && (
                    <p className="mt-1 inline-flex items-center gap-1 text-xs text-charcoal-500">
                      <MapPin className="h-3 w-3" /> {token.business_address}
                    </p>
                  )}
                </div>
                <TokenStatusPill status={token.status} />
              </div>

              <div className="my-6 bg-cream-50 border border-cream-200 rounded-2xl p-6 text-center">
                <p className="text-xs uppercase tracking-widest text-charcoal-400">
                  Token for {token.customer_name}
                </p>
                <p className="mt-1 font-mono text-5xl font-semibold text-forest-700">
                  {token.token_number}
                </p>
                <p className="mt-2 text-xs text-charcoal-500">
                  Currently serving:{' '}
                  <span className="font-mono font-semibold text-charcoal-900">
                    {token.currently_serving_token || '—'}
                  </span>
                  {token.counter_name ? ` • ${token.counter_name}` : ''}
                </p>
              </div>

              <div className="grid grid-cols-3 gap-3 text-center">
                <div className="p-3 rounded-xl bg-cream-50 border border-charcoal-100">
                  <p className="text-[11px] text-charcoal-400">Position</p>
                  <p className="mt-1 text-lg font-semibold text-charcoal-900">
                    {token.position > 0 ? `#${token.position}` : '—'}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-cream-50 border border-charcoal-100">
                  <p className="text-[11px] text-charcoal-400 flex items-center justify-center gap-1">
                    <Users className="h-3 w-3" /> Ahead
                  </p>
                  <p className="mt-1 text-lg font-semibold text-charcoal-900">
                    {token.people_ahead}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-cream-50 border border-charcoal-100">
                  <p className="text-[11px] text-charcoal-400 flex items-center justify-center gap-1">
                    <Clock className="h-3 w-3" /> Est. Wait
                  </p>
                  <p className="mt-1 text-lg font-semibold text-forest-700">
                    {token.status === 'waiting' ? `~${token.estimated_wait_minutes}m` : '—'}
                  </p>
                </div>
              </div>

              <div className="mt-6">
                <div className="flex justify-between text-xs text-charcoal-500 mb-1.5">
                  <span>Progress</span>
                  <span>{token.progress_percent}%</span>
                </div>
                <div className="h-2.5 rounded-full bg-cream-200 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-forest-600 transition-all duration-500"
                    style={{ width: `${token.progress_percent}%` }}
                  />
                </div>
              </div>

              {(token.status === 'waiting' || token.status === 'called') && (
                <button
                  disabled={leaving}
                  onClick={handleLeaveQueue}
                  className="mt-6 w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl border border-rose-200 bg-rose-50 text-rose-700 text-sm font-medium hover:bg-rose-100 transition-colors"
                >
                  <XCircle className="h-4 w-4" />
                  {leaving ? 'Leaving queue...' : 'Leave queue'}
                </button>
              )}

              {(token.status === 'cancelled' || token.status === 'completed') && (
                <Link
                  to={`/q/${token.public_code}`}
                  className="mt-6 w-full inline-flex items-center justify-center py-2.5 px-4 rounded-xl bg-forest-600 text-cream-50 text-sm font-medium hover:bg-forest-700"
                >
                  Rejoin queue
                </Link>
              )}
            </Card>
          </div>
        )}
      </main>
    </div>
  )
}
