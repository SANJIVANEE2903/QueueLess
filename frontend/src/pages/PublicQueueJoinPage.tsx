import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowRight, Clock, MapPin, Users, Wifi, WifiOff } from 'lucide-react'
import { BrandMark, Card, QueueStatusPill, SkeletonBlock } from '../components/ui/Primitives'
import { useQueueWebSocket } from '../hooks/useQueueWebSocket'
import { api, ApiError } from '../services/api'

function getOrCreateGuestKey(): string {
  const key = 'queueless_guest_session'
  let val = localStorage.getItem(key)
  if (!val) {
    val = `guest-${Math.random().toString(36).slice(2, 12)}`
    localStorage.setItem(key, val)
  }
  return val
}

export default function PublicQueueJoinPage() {
  const { publicCode = '' } = useParams()
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const [customerName, setCustomerName] = useState('')
  const [customerPhone, setCustomerPhone] = useState('')
  const [notes, setNotes] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [joining, setJoining] = useState(false)

  const { connectionMode } = useQueueWebSocket({
    path: publicCode ? `/ws/queues/${publicCode}` : null,
    onMessage: (msg: unknown) => {
      const payload = msg as { type?: string; queue?: unknown }
      if (payload?.queue) {
        queryClient.setQueryData(['public-queue', publicCode], payload.queue)
      }
    },
  })

  const { data: queue, isLoading, isError, error: loadError } = useQuery({
    queryKey: ['public-queue', publicCode],
    queryFn: () => api.getPublicQueue(publicCode),
    enabled: Boolean(publicCode),
    refetchInterval: connectionMode === 'live' ? 30_000 : 5_000,
  })

  const handleJoin = async (e: FormEvent) => {
    e.preventDefault()
    if (!publicCode) return
    setError(null)
    setJoining(true)
    try {
      const tracking = await api.joinPublicQueue(publicCode, {
        customer_name: customerName.trim(),
        customer_phone: customerPhone.trim() || undefined,
        notes: notes.trim() || undefined,
        guest_session_key: getOrCreateGuestKey(),
      })
      navigate(`/track/${tracking.tracking_token}`)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not join queue')
    } finally {
      setJoining(false)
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
              <Wifi className="h-3.5 w-3.5 text-forest-600" /> Live
            </>
          ) : (
            <>
              <WifiOff className="h-3.5 w-3.5 text-charcoal-400" /> Auto-refresh
            </>
          )}
        </span>
      </header>

      <main className="flex-1 max-w-lg w-full mx-auto px-4 py-10">
        {isLoading ? (
          <div className="space-y-4">
            <SkeletonBlock className="h-36" />
            <SkeletonBlock className="h-64" />
          </div>
        ) : isError || !queue ? (
          <Card className="p-8 text-center">
            <h1 className="font-display text-2xl text-charcoal-900">Queue not found</h1>
            <p className="mt-2 text-sm text-charcoal-500">
              {loadError instanceof Error
                ? loadError.message
                : 'This QR code may be invalid or expired.'}
            </p>
            <Link
              to="/"
              className="mt-6 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-forest-600 text-cream-50 text-sm font-medium"
            >
              Return home
            </Link>
          </Card>
        ) : (
          <div className="space-y-6">
            <Card className="p-6 sm:p-7">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-forest-700">
                    {queue.business_category}
                  </p>
                  <h1 className="mt-1 font-display text-2xl text-charcoal-900">
                    {queue.business_name}
                  </h1>
                  <p className="text-sm font-medium text-charcoal-700 mt-0.5">{queue.queue_name}</p>
                  {queue.business_address && (
                    <p className="mt-2 inline-flex items-center gap-1.5 text-xs text-charcoal-500">
                      <MapPin className="h-3.5 w-3.5" />
                      {queue.business_address}
                    </p>
                  )}
                </div>
                <QueueStatusPill status={queue.status} />
              </div>

              <div className="mt-6 grid grid-cols-3 gap-3 text-center">
                <div className="p-3 rounded-xl bg-cream-50 border border-charcoal-100">
                  <p className="text-[11px] text-charcoal-400">Serving Now</p>
                  <p className="mt-1 font-mono text-base font-semibold text-forest-700">
                    {queue.currently_serving_token || '—'}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-cream-50 border border-charcoal-100">
                  <p className="text-[11px] text-charcoal-400 flex items-center justify-center gap-1">
                    <Users className="h-3 w-3" /> Waiting
                  </p>
                  <p className="mt-1 text-base font-semibold text-charcoal-900">
                    {queue.waiting_count}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-cream-50 border border-charcoal-100">
                  <p className="text-[11px] text-charcoal-400 flex items-center justify-center gap-1">
                    <Clock className="h-3 w-3" /> Est. Wait
                  </p>
                  <p className="mt-1 text-base font-semibold text-charcoal-900">
                    ~{queue.estimated_wait_minutes}m
                  </p>
                </div>
              </div>
            </Card>

            <Card className="p-6 sm:p-7">
              <h2 className="text-lg font-semibold text-charcoal-900">Join the digital queue</h2>
              <p className="mt-1 text-sm text-charcoal-500">
                No account required. You will receive a live token immediately.
              </p>

              {queue.status !== 'active' ? (
                <div className="mt-5 p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-sm">
                  This queue is currently <strong>{queue.status}</strong> and not accepting new
                  check-ins right now.
                </div>
              ) : (
                <form onSubmit={handleJoin} className="mt-5 space-y-4">
                  {error && (
                    <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
                      {error}
                    </div>
                  )}
                  <div>
                    <label className="block text-xs font-medium text-charcoal-700 mb-1">
                      Your name *
                    </label>
                    <input
                      required
                      type="text"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="e.g. Jordan Taylor"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-charcoal-200 bg-cream-50 text-sm focus:outline-none focus:border-forest-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-charcoal-700 mb-1">
                      Phone (optional)
                    </label>
                    <input
                      type="tel"
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="+1 555 0100"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-charcoal-200 bg-cream-50 text-sm focus:outline-none focus:border-forest-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-charcoal-700 mb-1">
                      Notes (optional)
                    </label>
                    <input
                      type="text"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Any quick note for the desk"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-charcoal-200 bg-cream-50 text-sm focus:outline-none focus:border-forest-500"
                    />
                  </div>
                  <button
                    disabled={joining}
                    type="submit"
                    className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-forest-600 text-cream-50 text-sm font-medium hover:bg-forest-700 disabled:opacity-60 transition-colors shadow-subtle"
                  >
                    {joining ? 'Issuing token...' : 'Get my token'}
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </form>
              )}
            </Card>
          </div>
        )}
      </main>
    </div>
  )
}
