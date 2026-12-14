import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Card, SkeletonBlock } from '../components/ui/Primitives'
import { useAuth } from '../context/AuthContext'
import { DashboardLayout } from '../layouts/DashboardLayout'
import { api } from '../services/api'

export default function AnalyticsPage() {
  const { user } = useAuth()
  const businessId = user?.business_id ?? 0
  const [days, setDays] = useState(7)

  const { data, isLoading } = useQuery({
    queryKey: ['analytics', businessId, days],
    queryFn: () => api.getAnalytics(businessId, days),
    enabled: businessId > 0,
  })

  const maxDaily = Math.max(...(data?.daily_trends.map((d) => d.issued) ?? [1]), 1)
  const maxHourly = Math.max(...(data?.peak_hours.map((h) => h.count) ?? [1]), 1)

  return (
    <DashboardLayout
      title="Analytics & Performance"
      subtitle="Live metrics computed directly from queue tokens and service timestamps"
    >
      <div className="mb-6 flex justify-end">
        <select
          value={days}
          onChange={(e) => setDays(Number(e.target.value))}
          className="px-3.5 py-2 rounded-xl border border-charcoal-200 bg-white text-sm font-medium"
        >
          <option value={7}>Last 7 days</option>
          <option value={14}>Last 14 days</option>
          <option value={30}>Last 30 days</option>
        </select>
      </div>

      {isLoading || !data ? (
        <SkeletonBlock className="h-80" />
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
            <Card className="p-5">
              <p className="text-xs text-charcoal-400">Tokens Issued</p>
              <p className="mt-2 font-display text-3xl text-charcoal-900">
                {data.total_tokens_issued}
              </p>
            </Card>
            <Card className="p-5">
              <p className="text-xs text-charcoal-400">Customers Served</p>
              <p className="mt-2 font-display text-3xl text-forest-700">
                {data.total_customers_served}
              </p>
            </Card>
            <Card className="p-5">
              <p className="text-xs text-charcoal-400">Avg Wait Time</p>
              <p className="mt-2 font-display text-3xl text-charcoal-900">
                {data.average_wait_minutes}m
              </p>
            </Card>
            <Card className="p-5">
              <p className="text-xs text-charcoal-400">Avg Service Time</p>
              <p className="mt-2 font-display text-3xl text-charcoal-900">
                {data.average_service_minutes}m
              </p>
            </Card>
            <Card className="p-5">
              <p className="text-xs text-charcoal-400">Abandonment Rate</p>
              <p className="mt-2 font-display text-3xl text-charcoal-900">
                {data.abandonment_rate_percent}%
              </p>
            </Card>
          </div>

          <div className="grid lg:grid-cols-2 gap-6">
            {/* Daily Volume Chart */}
            <Card className="p-6">
              <h2 className="text-base font-semibold text-charcoal-900 mb-4">Daily Volume Trend</h2>
              <div className="space-y-3">
                {data.daily_trends.map((d) => (
                  <div key={d.date} className="space-y-1">
                    <div className="flex justify-between text-xs text-charcoal-600">
                      <span className="font-mono">{d.date}</span>
                      <span>
                        {d.served} served / {d.issued} issued
                      </span>
                    </div>
                    <div className="h-2.5 rounded-full bg-cream-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-forest-600"
                        style={{ width: `${Math.round((d.issued / maxDaily) * 100)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </Card>

            {/* Peak Hours Chart */}
            <Card className="p-6">
              <h2 className="text-base font-semibold text-charcoal-900 mb-4">
                Peak Hours Distribution
              </h2>
              {data.peak_hours.length === 0 ? (
                <p className="text-sm text-charcoal-500">No hourly volume data recorded yet.</p>
              ) : (
                <div className="space-y-3">
                  {data.peak_hours.map((h) => (
                    <div key={h.hour} className="flex items-center gap-3 text-xs">
                      <span className="font-mono w-12 text-charcoal-500">{h.label}</span>
                      <div className="flex-1 h-2.5 rounded-full bg-cream-100 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-forest-500"
                          style={{ width: `${Math.round((h.count / maxHourly) * 100)}%` }}
                        />
                      </div>
                      <span className="w-8 text-right font-semibold text-charcoal-800">
                        {h.count}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>

          {/* Counter Performance */}
          <Card className="overflow-hidden">
            <div className="px-6 py-4 border-b border-charcoal-100">
              <h2 className="text-base font-semibold text-charcoal-900">Counter Performance</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-cream-50 text-xs uppercase text-charcoal-400">
                  <tr>
                    <th className="px-6 py-3">Counter</th>
                    <th className="px-6 py-3">Customers Served</th>
                    <th className="px-6 py-3">Avg Service Duration</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-charcoal-100">
                  {data.counter_performance.map((c) => (
                    <tr key={c.counter_id}>
                      <td className="px-6 py-3 font-medium text-charcoal-900">{c.counter_name}</td>
                      <td className="px-6 py-3">{c.served_count}</td>
                      <td className="px-6 py-3">{c.avg_service_minutes} min</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}
    </DashboardLayout>
  )
}
