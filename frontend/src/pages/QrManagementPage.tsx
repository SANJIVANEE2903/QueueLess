import { useQuery } from '@tanstack/react-query'
import { Download, ExternalLink, Printer, QrCode } from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import { Link } from 'react-router-dom'
import { Card, EmptyState, SkeletonBlock } from '../components/ui/Primitives'
import { useAuth } from '../context/AuthContext'
import { DashboardLayout } from '../layouts/DashboardLayout'
import { api, getStoredToken } from '../services/api'

export default function QrManagementPage() {
  const { user } = useAuth()
  const businessId = user?.business_id ?? 0

  const { data: business } = useQuery({
    queryKey: ['business', businessId],
    queryFn: () => api.getBusiness(businessId),
    enabled: businessId > 0,
  })

  const { data: queues, isLoading } = useQuery({
    queryKey: ['queues', businessId],
    queryFn: () => api.listQueues(businessId),
    enabled: businessId > 0,
  })

  const origin = window.location.origin

  const handleDownloadPng = async (queueId: number, publicCode: string) => {
    const token = getStoredToken()
    const res = await fetch(api.getQrUrl(businessId, queueId), {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    })
    if (!res.ok) return
    const blob = await res.blob()
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `queueless-${publicCode}.png`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <DashboardLayout
      title="QR Code Stations"
      subtitle="Download PNGs or print counter-ready QR posters for instant guest check-in"
    >
      <div className="mb-6 flex justify-end no-print">
        <button
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-forest-600 text-cream-50 text-sm font-medium hover:bg-forest-700"
        >
          <Printer className="h-4 w-4" />
          Print QR Sheets
        </button>
      </div>

      {isLoading ? (
        <SkeletonBlock className="h-64" />
      ) : !queues?.length ? (
        <EmptyState
          icon={<QrCode className="h-5 w-5" />}
          title="No queues yet"
          description="Create a queue on the Overview page to generate its scannable QR code."
        />
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {queues.map((q) => {
            const joinUrl = `${origin}/q/${q.public_code}`
            return (
              <Card key={q.id} className="p-6 flex flex-col items-center text-center break-inside-avoid">
                <p className="text-xs font-semibold uppercase tracking-wider text-forest-700">
                  {business?.name || 'QueueLess'}
                </p>
                <h2 className="mt-1 font-display text-xl text-charcoal-900">{q.name}</h2>
                <p className="text-xs text-charcoal-500 mb-5">Scan to join the live queue</p>

                <div className="p-4 rounded-2xl bg-cream-50 border border-cream-200">
                  <QRCodeSVG
                    value={joinUrl}
                    size={180}
                    fgColor="#163B2B"
                    bgColor="#FDFBF7"
                    level="M"
                  />
                </div>

                <p className="mt-4 font-mono text-xs text-charcoal-500 break-all">{joinUrl}</p>

                <div className="mt-5 flex items-center gap-2 w-full no-print">
                  <button
                    onClick={() => handleDownloadPng(q.id, q.public_code)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-forest-600 text-cream-50 text-xs font-medium hover:bg-forest-700"
                  >
                    <Download className="h-3.5 w-3.5" /> Download PNG
                  </button>
                  <Link
                    to={`/q/${q.public_code}`}
                    target="_blank"
                    className="inline-flex items-center justify-center gap-1 py-2 px-3 rounded-xl border border-charcoal-200 bg-cream-50 text-charcoal-700 text-xs font-medium hover:bg-cream-100"
                  >
                    <ExternalLink className="h-3.5 w-3.5" /> Open
                  </Link>
                </div>
              </Card>
            )
          })}
        </div>
      )}
    </DashboardLayout>
  )
}
