import { useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { Card } from '../components/ui/Primitives'
import { useAuth } from '../context/AuthContext'
import { DashboardLayout } from '../layouts/DashboardLayout'
import { api, ApiError } from '../services/api'

export default function TeamCountersPage() {
  const { user } = useAuth()
  const businessId = user?.business_id ?? 0
  const queryClient = useQueryClient()

  const [svcForm, setSvcForm] = useState({ name: '', code_prefix: 'S', estimated_minutes: 10 })
  const [ctrForm, setCtrForm] = useState({ name: '', counter_number: '' })
  const [staffForm, setStaffForm] = useState({
    full_name: '',
    email: '',
    password: '',
    title: 'Service Representative',
    counter_id: '',
  })
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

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
  const { data: staff } = useQuery({
    queryKey: ['staff', businessId],
    queryFn: () => api.listStaff(businessId),
    enabled: businessId > 0,
  })

  const createService = useMutation({
    mutationFn: () => api.createService(businessId, svcForm),
    onSuccess: () => {
      setSvcForm({ name: '', code_prefix: 'S', estimated_minutes: 10 })
      setErrorMsg(null)
      queryClient.invalidateQueries({ queryKey: ['services', businessId] })
    },
    onError: (e) => setErrorMsg(e instanceof ApiError ? e.message : 'Failed to add service'),
  })

  const createCounter = useMutation({
    mutationFn: () => api.createCounter(businessId, ctrForm),
    onSuccess: () => {
      setCtrForm({ name: '', counter_number: '' })
      setErrorMsg(null)
      queryClient.invalidateQueries({ queryKey: ['counters', businessId] })
    },
    onError: (e) => setErrorMsg(e instanceof ApiError ? e.message : 'Failed to add counter'),
  })

  const toggleCounter = useMutation({
    mutationFn: ({ id, is_open }: { id: number; is_open: boolean }) =>
      api.toggleCounter(businessId, id, is_open),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['counters', businessId] }),
  })

  const createStaff = useMutation({
    mutationFn: () =>
      api.createStaff(businessId, {
        full_name: staffForm.full_name,
        email: staffForm.email,
        password: staffForm.password,
        title: staffForm.title,
        counter_id: staffForm.counter_id ? Number(staffForm.counter_id) : null,
      }),
    onSuccess: () => {
      setStaffForm({
        full_name: '',
        email: '',
        password: '',
        title: 'Service Representative',
        counter_id: '',
      })
      setErrorMsg(null)
      queryClient.invalidateQueries({ queryKey: ['staff', businessId] })
    },
    onError: (e) => setErrorMsg(e instanceof ApiError ? e.message : 'Failed to add staff'),
  })

  const submitForm = (fn: () => void) => (e: FormEvent) => {
    e.preventDefault()
    fn()
  }

  return (
    <DashboardLayout
      title="Team, Services & Counters"
      subtitle="Configure service lines, physical/virtual counters, and staff accounts"
    >
      {errorMsg && (
        <div className="mb-6 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
          {errorMsg}
        </div>
      )}

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Services */}
        <Card className="p-6 space-y-4">
          <h2 className="text-base font-semibold text-charcoal-900">Services</h2>
          <form onSubmit={submitForm(() => createService.mutate())} className="space-y-2.5">
            <input
              required
              placeholder="Service name (e.g. Consultation)"
              value={svcForm.name}
              onChange={(e) => setSvcForm({ ...svcForm, name: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-charcoal-200 bg-cream-50 text-sm"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                required
                maxLength={6}
                placeholder="Prefix (A)"
                value={svcForm.code_prefix}
                onChange={(e) => setSvcForm({ ...svcForm, code_prefix: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-charcoal-200 bg-cream-50 text-sm"
              />
              <input
                required
                type="number"
                min={1}
                placeholder="Est. min"
                value={svcForm.estimated_minutes}
                onChange={(e) =>
                  setSvcForm({ ...svcForm, estimated_minutes: Number(e.target.value) })
                }
                className="w-full px-3 py-2 rounded-xl border border-charcoal-200 bg-cream-50 text-sm"
              />
            </div>
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-xl bg-forest-600 text-cream-50 text-xs font-medium"
            >
              <Plus className="h-3.5 w-3.5" /> Add Service
            </button>
          </form>
          <div className="divide-y divide-charcoal-100">
            {services?.map((s) => (
              <div key={s.id} className="py-2.5 flex items-center justify-between text-sm">
                <span className="font-medium text-charcoal-800">{s.name}</span>
                <span className="font-mono text-xs text-charcoal-500">
                  {s.code_prefix} • {s.estimated_minutes}m
                </span>
              </div>
            ))}
          </div>
        </Card>

        {/* Counters */}
        <Card className="p-6 space-y-4">
          <h2 className="text-base font-semibold text-charcoal-900">Counters</h2>
          <form onSubmit={submitForm(() => createCounter.mutate())} className="space-y-2.5">
            <input
              required
              placeholder="Counter name (e.g. Desk 1)"
              value={ctrForm.name}
              onChange={(e) => setCtrForm({ ...ctrForm, name: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-charcoal-200 bg-cream-50 text-sm"
            />
            <input
              required
              placeholder="Counter number (e.g. C1)"
              value={ctrForm.counter_number}
              onChange={(e) => setCtrForm({ ...ctrForm, counter_number: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-charcoal-200 bg-cream-50 text-sm"
            />
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-xl bg-forest-600 text-cream-50 text-xs font-medium"
            >
              <Plus className="h-3.5 w-3.5" /> Add Counter
            </button>
          </form>
          <div className="divide-y divide-charcoal-100">
            {counters?.map((c) => (
              <div key={c.id} className="py-2.5 flex items-center justify-between text-sm">
                <div>
                  <p className="font-medium text-charcoal-800">{c.name}</p>
                  <p className="text-xs text-charcoal-400">#{c.counter_number}</p>
                </div>
                <button
                  onClick={() => toggleCounter.mutate({ id: c.id, is_open: !c.is_open })}
                  className={`px-2.5 py-1 rounded-full text-xs font-medium border ${
                    c.is_open
                      ? 'bg-forest-50 text-forest-700 border-forest-200'
                      : 'bg-charcoal-50 text-charcoal-500 border-charcoal-200'
                  }`}
                >
                  {c.is_open ? 'Open' : 'Closed'}
                </button>
              </div>
            ))}
          </div>
        </Card>

        {/* Staff */}
        <Card className="p-6 space-y-4">
          <h2 className="text-base font-semibold text-charcoal-900">Staff Members</h2>
          <form onSubmit={submitForm(() => createStaff.mutate())} className="space-y-2.5">
            <input
              required
              placeholder="Full name"
              value={staffForm.full_name}
              onChange={(e) => setStaffForm({ ...staffForm, full_name: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-charcoal-200 bg-cream-50 text-sm"
            />
            <input
              required
              type="email"
              placeholder="Staff email"
              value={staffForm.email}
              onChange={(e) => setStaffForm({ ...staffForm, email: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-charcoal-200 bg-cream-50 text-sm"
            />
            <input
              required
              minLength={8}
              type="password"
              placeholder="Temporary password"
              value={staffForm.password}
              onChange={(e) => setStaffForm({ ...staffForm, password: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-charcoal-200 bg-cream-50 text-sm"
            />
            <select
              value={staffForm.counter_id}
              onChange={(e) => setStaffForm({ ...staffForm, counter_id: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-charcoal-200 bg-cream-50 text-sm"
            >
              <option value="">Assign counter (optional)</option>
              {counters?.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-xl bg-forest-600 text-cream-50 text-xs font-medium"
            >
              <Plus className="h-3.5 w-3.5" /> Add Staff Account
            </button>
          </form>
          <div className="divide-y divide-charcoal-100">
            {staff?.map((m) => (
              <div key={m.id} className="py-2.5 text-sm">
                <p className="font-medium text-charcoal-800">{m.full_name}</p>
                <p className="text-xs text-charcoal-500">
                  {m.email} {m.counter_name ? `• ${m.counter_name}` : ''}
                </p>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </DashboardLayout>
  )
}
