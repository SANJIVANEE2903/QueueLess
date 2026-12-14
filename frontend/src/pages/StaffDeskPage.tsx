import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  CheckCircle2,
  Megaphone,
  Pause,
  Play,
  RotateCcw,
  SkipForward,
  UserCheck,
  Users,
  XCircle,
} from 'lucide-react'
import {
  Card,
  EmptyState,
  QueueStatusPill,
  SkeletonBlock,
  TokenStatusPill,
} from '../components/ui/Primitives'
import { useAuth } from '../context/AuthContext'
import { useQueueWebSocket } from '../hooks/useQueueWebSocket'
import { DashboardLayout } from '../layouts/DashboardLayout'
import { api, ApiError, getStoredToken } from '../services/api'

export default function StaffDeskPage() {
  const { user } = useAuth()
  const businessId = user?.business_id ?? 0
  const queryClient = useQueryClient()
  const jwt = getStoredToken()

  const [selectedQueueId, setSelectedQueueId] = useState<number>(0)
  const [selectedCounterId, setSelectedCounterId] = useState<number | undefined>(undefined)
  const [actionError, setActionError] = useState<string | null>(null)

  useQueueWebSocket({
    path: businessId && jwt ? `/ws/businesses/${businessId}?token=${encodeURIComponent(jwt)}` : null,
    onMessage: () => {
      queryClient.invalidateQueries({ queryKey: ['queues', businessId] })
      queryClient.invalidateQueries({ queryKey: ['queue-tokens', businessId] })
    },
  })

  const { data: queues, isLoading: queuesLoading } = useQuery({
    queryKey: ['queues', businessId],
    queryFn: () => api.listQueues(businessId),
    enabled: businessId > 0,
  })

  const { data: counters } = useQuery({
    queryKey: ['counters', businessId],
    queryFn: () => api.listCounters(businessId),
    enabled: businessId > 0,
  })

  const activeQueue = queues?.find((q) => q.id === selectedQueueId) ?? queues?.[0]
  const queueId = activeQueue?.id ?? 0

  const { data: tokens, isLoading: tokensLoading } = useQuery({
    queryKey: ['queue-tokens', businessId, queueId],
    queryFn: () => api.listQueueTokens(businessId, queueId),
    enabled: businessId > 0 && queueId > 0,
    refetchInterval: 8_000,
  })

  const refreshAll = () => {
    setActionError(null)
    queryClient.invalidateQueries({ queryKey: ['queues', businessId] })
    queryClient.invalidateQueries({ queryKey: ['queue-tokens', businessId, queueId] })
  }

  const callNextMutation = useMutation({
    mutationFn: () => api.callNext(businessId, queueId, selectedCounterId),
    onSuccess: refreshAll,
    onError: (err) => setActionError(err instanceof ApiError ? err.message : 'Unable to call next'),
  })

  const tokenActionMutation = useMutation({
    mutationFn: ({
      tokenId,
      action,
    }: {
      tokenId: number
      action: 'serve' | 'complete' | 'skip' | 'recall' | 'cancel'
    }) => api.tokenAction(businessId, queueId, tokenId, action),
    onSuccess: refreshAll,
    onError: (err) => setActionError(err instanceof ApiError ? err.message : 'Action failed'),
  })

  const toggleQueueMutation = useMutation({
    mutationFn: (action: 'pause' | 'resume') =>
      action === 'pause' ? api.pauseQueue(businessId, queueId) : api.resumeQueue(businessId, queueId),
    onSuccess: refreshAll,
  })

  const activeTokens =
    tokens?.filter((t) => ['called', 'serving', 'waiting', 'skipped'].includes(t.status)) ?? []
  const currentActive = tokens?.find((t) => t.status === 'serving' || t.status === 'called')

  return (
    <DashboardLayout
      title="Staff Queue Desk"
      subtitle="Call next tokens, serve customers, and manage counter flow in real time"
    >
      {queuesLoading ? (
        <SkeletonBlock className="h-48" />
      ) : !activeQueue ? (
        <EmptyState
          icon={<Users className="h-5 w-5" />}
          title="No queues available"
          description="Ask the business owner to create a queue first."
        />
      ) : (
        <div className="space-y-6">
          {/* Controls Bar */}
          <Card className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <select
                value={queueId}
                onChange={(e) => setSelectedQueueId(Number(e.target.value))}
                className="px-3.5 py-2 rounded-xl border border-charcoal-200 bg-cream-50 text-sm font-medium focus:outline-none focus:border-forest-500"
              >
                {queues?.map((q) => (
                  <option key={q.id} value={q.id}>
                    {q.name} ({q.waiting_count} waiting)
                  </option>
                ))}
              </select>

              <select
                value={selectedCounterId ?? ''}
                onChange={(e) =>
                  setSelectedCounterId(e.target.value ? Number(e.target.value) : undefined)
                }
                className="px-3.5 py-2 rounded-xl border border-charcoal-200 bg-cream-50 text-sm focus:outline-none focus:border-forest-500"
              >
                <option value="">Default Counter</option>
                {counters?.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} (#{c.counter_number})
                  </option>
                ))}
              </select>

              <QueueStatusPill status={activeQueue.status} />
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {activeQueue.status === 'active' ? (
                <button
                  onClick={() => toggleQueueMutation.mutate('pause')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-amber-200 bg-amber-50 text-amber-800 text-xs font-semibold hover:bg-amber-100"
                >
                  <Pause className="h-3.5 w-3.5" /> Pause Queue
                </button>
              ) : (
                <button
                  onClick={() => toggleQueueMutation.mutate('resume')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-forest-200 bg-forest-50 text-forest-700 text-xs font-semibold hover:bg-forest-100"
                >
                  <Play className="h-3.5 w-3.5" /> Resume Queue
                </button>
              )}

              <button
                onClick={() => callNextMutation.mutate()}
                disabled={callNextMutation.isPending}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-forest-600 text-cream-50 text-sm font-medium hover:bg-forest-700 transition-colors shadow-subtle"
              >
                <Megaphone className="h-4 w-4" />
                Call Next Token
              </button>
            </div>
          </Card>

          {actionError && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
              {actionError}
            </div>
          )}

          {/* Currently Called / Serving */}
          {currentActive && (
            <Card className="p-6 border-forest-200 bg-forest-50/40">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-forest-700">
                    Active Token
                  </p>
                  <div className="mt-1 flex items-center gap-3">
                    <span className="font-mono text-3xl font-semibold text-charcoal-900">
                      {currentActive.token_number}
                    </span>
                    <TokenStatusPill status={currentActive.status} />
                  </div>
                  <p className="mt-1 text-sm text-charcoal-600">
                    {currentActive.customer_name}
                    {currentActive.counter_name ? ` • ${currentActive.counter_name}` : ''}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  {currentActive.status === 'called' && (
                    <>
                      <button
                        onClick={() =>
                          tokenActionMutation.mutate({ tokenId: currentActive.id, action: 'serve' })
                        }
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-forest-600 text-cream-50 text-xs font-semibold hover:bg-forest-700"
                      >
                        <UserCheck className="h-4 w-4" /> Start Serving
                      </button>
                      <button
                        onClick={() =>
                          tokenActionMutation.mutate({ tokenId: currentActive.id, action: 'recall' })
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-charcoal-200 bg-white text-charcoal-700 text-xs font-medium hover:bg-cream-100"
                      >
                        <RotateCcw className="h-3.5 w-3.5" /> Recall
                      </button>
                    </>
                  )}
                  {currentActive.status === 'serving' && (
                    <button
                      onClick={() =>
                        tokenActionMutation.mutate({
                          tokenId: currentActive.id,
                          action: 'complete',
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-forest-600 text-cream-50 text-xs font-semibold hover:bg-forest-700"
                    >
                      <CheckCircle2 className="h-4 w-4" /> Complete Service
                    </button>
                  )}
                  <button
                    onClick={() =>
                      tokenActionMutation.mutate({ tokenId: currentActive.id, action: 'skip' })
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-orange-200 bg-orange-50 text-orange-700 text-xs font-medium hover:bg-orange-100"
                  >
                    <SkipForward className="h-3.5 w-3.5" /> Skip
                  </button>
                </div>
              </div>
            </Card>
          )}

          {/* Queue Token List */}
          <Card className="overflow-hidden">
            <div className="px-6 py-4 border-b border-charcoal-100 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-charcoal-900">
                Queue Lineup ({activeTokens.length})
              </h2>
            </div>
            {tokensLoading ? (
              <div className="p-6">
                <SkeletonBlock className="h-32" />
              </div>
            ) : activeTokens.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  icon={<Users className="h-5 w-5" />}
                  title="Queue is currently clear"
                  description="New customers scanning the QR code will appear here automatically."
                />
              </div>
            ) : (
              <div className="divide-y divide-charcoal-100">
                {activeTokens.map((tok) => (
                  <div
                    key={tok.id}
                    className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-cream-50/60"
                  >
                    <div className="flex items-center gap-4">
                      <span className="font-mono text-lg font-semibold text-forest-700 w-20">
                        {tok.token_number}
                      </span>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium text-charcoal-900">
                            {tok.customer_name}
                          </span>
                          <TokenStatusPill status={tok.status} />
                        </div>
                        <p className="text-xs text-charcoal-500">
                          {tok.status === 'waiting'
                            ? `Pos #${tok.position} • Est. ~${tok.estimated_wait_minutes}m`
                            : tok.counter_name || 'Assigned counter'}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {tok.status === 'skipped' && (
                        <button
                          onClick={() =>
                            tokenActionMutation.mutate({ tokenId: tok.id, action: 'recall' })
                          }
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-charcoal-200 bg-white text-xs font-medium text-charcoal-700 hover:bg-cream-100"
                        >
                          <RotateCcw className="h-3.5 w-3.5" /> Recall
                        </button>
                      )}
                      {tok.status === 'called' && (
                        <button
                          onClick={() =>
                            tokenActionMutation.mutate({ tokenId: tok.id, action: 'serve' })
                          }
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-forest-600 text-cream-50 text-xs font-medium"
                        >
                          Serve
                        </button>
                      )}
                      {tok.status === 'serving' && (
                        <button
                          onClick={() =>
                            tokenActionMutation.mutate({ tokenId: tok.id, action: 'complete' })
                          }
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-forest-600 text-cream-50 text-xs font-medium"
                        >
                          Complete
                        </button>
                      )}
                      {(tok.status === 'waiting' || tok.status === 'called') && (
                        <button
                          onClick={() =>
                            tokenActionMutation.mutate({ tokenId: tok.id, action: 'skip' })
                          }
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-orange-200 text-orange-700 text-xs font-medium hover:bg-orange-50"
                        >
                          Skip
                        </button>
                      )}
                      {tok.status !== 'completed' && tok.status !== 'cancelled' && (
                        <button
                          onClick={() =>
                            tokenActionMutation.mutate({ tokenId: tok.id, action: 'cancel' })
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-rose-600 text-xs hover:bg-rose-50"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}
    </DashboardLayout>
  )
}
