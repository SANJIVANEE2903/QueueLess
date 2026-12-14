import { useQuery } from '@tanstack/react-query'
import { AlertTriangle, CheckCircle2, Clock, Sparkles, TrendingUp } from 'lucide-react'
import { Card, SkeletonBlock } from '../components/ui/Primitives'
import { useAuth } from '../context/AuthContext'
import { DashboardLayout } from '../layouts/DashboardLayout'
import { api } from '../services/api'

export default function IntelligencePage() {
  const { user } = useAuth()
  const businessId = user?.business_id ?? 0

  const { data: intel, isLoading } = useQuery({
    queryKey: ['intelligence', businessId],
    queryFn: () => api.getIntelligence(businessId),
    enabled: businessId > 0,
    refetchInterval: 15_000,
  })

  return (
    <DashboardLayout
      title="Smart Queue Intelligence"
      subtitle="Explainable statistical wait estimates, anomaly detection, and staffing recommendations"
    >
      {isLoading || !intel ? (
        <SkeletonBlock className="h-72" />
      ) : (
        <div className="space-y-6">
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card className="p-5">
              <p className="text-xs text-charcoal-400">Est. Avg Service</p>
              <p className="mt-2 font-display text-3xl text-charcoal-900">
                {intel.estimated_avg_service_minutes}m
              </p>
            </Card>
            <Card className="p-5">
              <p className="text-xs text-charcoal-400">Service Efficiency</p>
              <p className="mt-2 font-display text-3xl text-forest-700">
                {intel.service_efficiency_percent}%
              </p>
            </Card>
            <Card className="p-5">
              <p className="text-xs text-charcoal-400">Peak Hour</p>
              <p className="mt-2 font-display text-3xl text-charcoal-900">
                {intel.peak_hour_label || '—'}
              </p>
            </Card>
            <Card className="p-5">
              <p className="text-xs text-charcoal-400">Open Counters</p>
              <p className="mt-2 font-display text-3xl text-charcoal-900">
                {intel.open_counters_count}
              </p>
            </Card>
          </div>

          <div className="grid lg:grid-cols-2 gap-6">
            <Card className="p-6">
              <div className="flex items-center gap-2 mb-4">
                <Sparkles className="h-5 w-5 text-forest-600" />
                <h2 className="text-base font-semibold text-charcoal-900">
                  Operational Recommendations
                </h2>
              </div>
              <ul className="space-y-3">
                {intel.recommendations.map((rec, i) => (
                  <li
                    key={i}
                    className="p-3.5 rounded-xl bg-cream-50 border border-charcoal-100 text-sm text-charcoal-700 flex items-start gap-2.5"
                  >
                    <CheckCircle2 className="h-4 w-4 text-forest-600 shrink-0 mt-0.5" />
                    <span>{rec}</span>
                  </li>
                ))}
              </ul>
            </Card>

            <Card className="p-6">
              <div className="flex items-center gap-2 mb-4">
                <TrendingUp className="h-5 w-5 text-forest-600" />
                <h2 className="text-base font-semibold text-charcoal-900">
                  Daily Performance Comparison
                </h2>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="p-4 rounded-xl bg-cream-50 border border-charcoal-100">
                  <p className="text-xs text-charcoal-400">Today Served</p>
                  <p className="mt-1 font-display text-2xl text-charcoal-900">
                    {intel.daily_comparison.today_served}
                  </p>
                  <p className="mt-1 text-xs text-forest-700">
                    {intel.daily_comparison.served_delta_percent >= 0 ? '+' : ''}
                    {intel.daily_comparison.served_delta_percent}% vs yesterday
                  </p>
                </div>
                <div className="p-4 rounded-xl bg-cream-50 border border-charcoal-100">
                  <p className="text-xs text-charcoal-400">Yesterday Served</p>
                  <p className="mt-1 font-display text-2xl text-charcoal-900">
                    {intel.daily_comparison.yesterday_served}
                  </p>
                  <p className="mt-1 text-xs text-charcoal-500">
                    Avg wait: {intel.daily_comparison.yesterday_avg_wait_minutes}m
                  </p>
                </div>
              </div>

              <div className="mt-5">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-charcoal-400 mb-2">
                  Long-Wait Anomaly Alerts ({intel.long_wait_alerts.length})
                </h3>
                {intel.long_wait_alerts.length === 0 ? (
                  <p className="text-sm text-charcoal-500 flex items-center gap-2">
                    <Clock className="h-4 w-4 text-forest-600" /> No tokens exceeding wait threshold.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {intel.long_wait_alerts.map((a) => (
                      <div
                        key={a.token_id}
                        className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-center justify-between"
                      >
                        <span className="flex items-center gap-2">
                          <AlertTriangle className="h-4 w-4 text-amber-600" />
                          <strong>{a.token_number}</strong> ({a.customer_name}) in {a.queue_name}
                        </span>
                        <span className="font-mono font-semibold">{a.waiting_minutes}m</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </Card>
          </div>
        </div>
      )}
    </DashboardLayout>
  )
}
