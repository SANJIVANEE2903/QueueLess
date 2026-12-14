import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ExternalLink, Pause, Play, Plus, QrCode, Users } from 'lucide-react'
import { Card, EmptyState, QueueStatusPill, SkeletonBlock } from '../components/ui/Primitives'
import { useAuth } from '../context/AuthContext'
import { useQueueWebSocket } from '../hooks/useQueueWebSocket'
import { DashboardLayout } from '../layouts/DashboardLayout'
import { api, ApiError, getStoredToken } from '../services/api'

export default function OwnerDashboardPage() {
  const { user } = useAuth()
  const businessId = user?.business_id ?? 0
  const queryClient = useQueryClient()
  const token = getStoredToken()

  const [queueName, setQueueName] = useState('')
  const [serviceId, setServiceId] = useState<number>(0)
  const [counterId, setCounterId] = useState<string>('')
  const [formError, setFormError] = useState<string | null>(null)

  useQueueWebSocket({
    path: businessId && token ? `/ws/businesses/${businessId}?token=${encodeURIComponent(token)}` : null,
    onMessage: () => {
      queryClient.invalidateQueries({ queryKey: ['queues', businessId] })
      queryClient.invalidateQueries({ queryKey: ['analytics', businessId] })
    },
  })

  const { data: business } = useQuery({
    queryKey: ['business', businessId],
    queryFn: () => api.getBusiness(businessId),
    enabled: businessId > 0,
  })

  const { data: queues, isLoading: queuesLoading } = useQuery({
    queryKey: ['queues', businessId],
    queryFn: () => api.listQueues(businessId),
    enabled: businessId > 0,
  })

  const { data: services } = useQuery({
    queryKey: ['services', businessId],
    queryFn: () => api.listServices(businessId),
    enabled: businessId > 0,
  })

  const { data: counters } = useQuery({
    queryKey: ['counters', businessId],
    queryFn: () => api.listCounters(businessId),
    enabled: businessId > 0,
  })

  const { data: analytics } = useQuery({
    queryKey: ['analytics', businessId],
    queryFn: () => api.getAnalytics(businessId, 7),
    enabled: businessId > 0,
  })

  const createQueueMutation = useMutation({
    mutationFn: (payload: { service_id: number; default_counter_id?: number | null; name: string }) =>
      api.createQueue(businessId, payload),
    onSuccess: () => {
      setQueueName('')
      setFormError(null)
      queryClient.invalidateQueries({ queryKey: ['queues', businessId] })
    },
    onError: (err) => setFormError(err instanceof ApiError ? err.message : 'Failed to create queue'),
  })

  const toggleStatusMutation = useMutation({
    mutationFn: ({ queueId, action }: { queueId: number; action: 'pause' | 'resume' }) =>
      action === 'pause' ? api.pauseQueue(businessId, queueId) : api.resumeQueue(businessId, queueId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['queues', businessId] }),
  })

  const handleCreateQueue = (e: FormEvent) => {
    e.preventDefault()
    const resolvedSvc = serviceId || services?.[0]?.id
    if (!resolvedSvc) {
      setFormError('Please create a service first under Team & Counters.')
      return
    }
    createQueueMutation.mutate({
      name: queueName,
      service_id: resolvedSvc,
      default_counter_id: counterId ? Number(counterId) : null,
    })
  }

  const totalWaiting = queues?.reduce((sum, q) => sum + q.waiting_count, 0) ?? 0

  return (
    <DashboardLayout
      title={business?.name || 'Business Dashboard'}
      subtitle={business ? `${business.category} • Real-time queue operations` : 'Loading workspace...'}
    >
      {/* Top KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <Card className="p-5">
          <p className="text-xs font-medium text-charcoal-400">Active Queues</p>
          <p className="mt-2 font-display text-3xl text-charcoal-900">{queues?.length ?? 0}</p>
        </Card>
        <Card className="p-5">
          <p className="text-xs font-medium text-charcoal-400">Waiting Now</p>
          <p className="mt-2 font-display text-3xl text-forest-700">{totalWaiting}</p>
        </Card>
        <Card className="p-5">
          <p className="text-xs font-medium text-charcoal-400">Served (7d)</p>
          <p className="mt-2 font-display text-3xl text-charcoal-900">
            {analytics?.total_customers_served ?? 0}
          </p>
        </Card>
        <Card className="p-5">
          <p className="text-xs font-medium text-charcoal-400">Avg Wait (7d)</p>
          <p className="mt-2 font-display text-3xl text-charcoal-900">
            {analytics?.average_wait_minutes ?? 0}m
          </p>
        </Card>
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        {/* Queues List */}
        <div className="lg:col-span-8 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-charcoal-900">Your Queues</h2>
            <Link to="/staff" className="text-xs font-medium text-forest-700 hover:underline">
              Open Staff Desk →
            </Link>
          </div>

          {queuesLoading ? (
            <div className="space-y-3">
              <SkeletonBlock className="h-28" />
              <SkeletonBlock className="h-28" />
            </div>
          ) : !queues || queues.length === 0 ? (
            <EmptyState
              icon={<Users className="h-5 w-5" />}
              title="No queues created yet"
              description="Create a service under Team & Counters, then launch your first digital queue."
            />
          ) : (
            <div className="space-y-3">
              {queues.map((q) => (
                <Card key={q.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2.5">
                      <h3 className="font-semibold text-charcoal-900">{q.name}</h3>
                      <QueueStatusPill status={q.status} />
                    </div>
                    <p className="mt-1 text-xs text-charcoal-500">
                      Service: {q.service_name || 'General'} • Waiting:{' '}
                      <strong className="text-charcoal-800">{q.waiting_count}</strong> • Serving:{' '}
                      <span className="font-mono font-semibold text-forest-700">
                        {q.serving_token || '—'}
                      </span>{' '}
                      • Est. Wait: ~{q.estimated_wait_minutes}m
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      to={`/q/${q.public_code}`}
                      target="_blank"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-charcoal-200 bg-cream-50 text-xs font-medium text-charcoal-700 hover:bg-cream-100"
                    >
                      Public Link <ExternalLink className="h-3.5 w-3.5" />
                    </Link>
                    <Link
                      to="/dashboard/qr"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-charcoal-200 bg-white text-xs font-medium text-charcoal-700 hover:bg-cream-100"
                    >
                      <QrCode className="h-3.5 w-3.5" /> QR
                    </Link>
                    {q.status === 'active' ? (
                      <button
                        onClick={() => toggleStatusMutation.mutate({ queueId: q.id, action: 'pause' })}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-medium hover:bg-amber-100"
                      >
                        <Pause className="h-3.5 w-3.5" /> Pause
                      </button>
                    ) : (
                      <button
                        onClick={() => toggleStatusMutation.mutate({ queueId: q.id, action: 'resume' })}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-forest-50 border border-forest-200 text-forest-700 text-xs font-medium hover:bg-forest-100"
                      >
                        <Play className="h-3.5 w-3.5" /> Resume
                      </button>
                    )}
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>

        {/* Create Queue Card */}
        <div className="lg:col-span-4">
          <Card className="p-6">
            <h2 className="text-base font-semibold text-charcoal-900">Launch a new queue</h2>
            <p className="mt-1 text-xs text-charcoal-500">
              Each queue gets its own public URL and scannable QR code.
            </p>
            {formError && (
              <div className="mt-3 p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">
                {formError}
              </div>
            )}
            <form onSubmit={handleCreateQueue} className="mt-4 space-y-3">
              <div>
                <label className="block text-xs font-medium text-charcoal-700 mb-1">
                  Queue name
                </label>
                <input
                  required
                  type="text"
                  value={queueName}
                  onChange={(e) => setQueueName(e.target.value)}
                  placeholder="Morning Check-in"
                  className="w-full px-3 py-2 rounded-xl border border-charcoal-200 bg-cream-50 text-sm focus:outline-none focus:border-forest-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-charcoal-700 mb-1">Service</label>
                <select
                  value={serviceId || services?.[0]?.id || ''}
                  onChange={(e) => setServiceId(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border border-charcoal-200 bg-cream-50 text-sm focus:outline-none focus:border-forest-500"
                >
                  {!services?.length && <option value="">No services yet</option>}
                  {services?.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.code_prefix})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-charcoal-700 mb-1">
                  Default counter (optional)
                </label>
                <select
                  value={counterId}
                  onChange={(e) => setCounterId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-charcoal-200 bg-cream-50 text-sm focus:outline-none focus:border-forest-500"
                >
                  <option value="">Any counter</option>
                  {counters?.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} (#{c.counter_number})
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="submit"
                disabled={createQueueMutation.isPending}
                className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl bg-forest-600 text-cream-50 text-sm font-medium hover:bg-forest-700 transition-colors"
              >
                <Plus className="h-4 w-4" />
                Create Queue
              </button>
            </form>
          </Card>
        </div>
      </div>
    </DashboardLayout>
  )
}
