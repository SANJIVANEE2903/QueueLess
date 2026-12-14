import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { BrandMark } from '../components/ui/Primitives'
import { useAuth } from '../context/AuthContext'
import { ApiError } from '../services/api'

export default function RegisterPage() {
  const { registerBusiness, registerCustomer } = useAuth()
  const navigate = useNavigate()
  const [mode, setMode] = useState<'business' | 'customer'>('business')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const [form, setForm] = useState({
    full_name: '',
    email: '',
    password: '',
    phone: '',
    business_name: '',
    category: 'Healthcare',
    address: '',
  })

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      if (mode === 'business') {
        await registerBusiness({
          full_name: form.full_name,
          email: form.email,
          password: form.password,
          phone: form.phone || undefined,
          business_name: form.business_name,
          category: form.category,
          address: form.address || undefined,
        })
        navigate('/dashboard')
      } else {
        await registerCustomer({
          full_name: form.full_name,
          email: form.email,
          password: form.password,
          phone: form.phone || undefined,
        })
        navigate('/')
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Registration failed')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen bg-cream-50 flex flex-col justify-center py-12 px-4 sm:px-6">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
        <Link to="/" className="inline-block">
          <BrandMark />
        </Link>
        <h1 className="mt-6 font-display text-3xl text-charcoal-900">Create your account</h1>
        <p className="mt-2 text-sm text-charcoal-500">
          Set up a business workspace or a personal customer profile.
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white border border-charcoal-100 rounded-2xl p-8 shadow-card">
          <div className="grid grid-cols-2 p-1 rounded-xl bg-cream-100 mb-6">
            <button
              type="button"
              onClick={() => setMode('business')}
              className={`py-2 rounded-lg text-xs font-semibold transition-colors ${
                mode === 'business' ? 'bg-white text-charcoal-900 shadow-subtle' : 'text-charcoal-500'
              }`}
            >
              Business Owner
            </button>
            <button
              type="button"
              onClick={() => setMode('customer')}
              className={`py-2 rounded-lg text-xs font-semibold transition-colors ${
                mode === 'customer' ? 'bg-white text-charcoal-900 shadow-subtle' : 'text-charcoal-500'
              }`}
            >
              Customer
            </button>
          </div>

          {error && (
            <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-charcoal-700 mb-1">Full name</label>
              <input
                required
                type="text"
                value={form.full_name}
                onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-charcoal-200 bg-cream-50 text-sm focus:outline-none focus:border-forest-500"
              />
            </div>

            {mode === 'business' && (
              <>
                <div>
                  <label className="block text-xs font-medium text-charcoal-700 mb-1">
                    Business name
                  </label>
                  <input
                    required
                    type="text"
                    value={form.business_name}
                    onChange={(e) => setForm({ ...form, business_name: e.target.value })}
                    placeholder="Oakwood Clinic"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-charcoal-200 bg-cream-50 text-sm focus:outline-none focus:border-forest-500"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-charcoal-700 mb-1">
                      Category
                    </label>
                    <select
                      value={form.category}
                      onChange={(e) => setForm({ ...form, category: e.target.value })}
                      className="w-full px-3 py-2.5 rounded-xl border border-charcoal-200 bg-cream-50 text-sm focus:outline-none focus:border-forest-500"
                    >
                      <option>Healthcare</option>
                      <option>Restaurant & Café</option>
                      <option>Salon & Spa</option>
                      <option>Banking & Finance</option>
                      <option>Education</option>
                      <option>Government</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-charcoal-700 mb-1">
                      Phone
                    </label>
                    <input
                      type="text"
                      value={form.phone}
                      onChange={(e) => setForm({ ...form, phone: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-charcoal-200 bg-cream-50 text-sm focus:outline-none focus:border-forest-500"
                    />
                  </div>
                </div>
              </>
            )}

            <div>
              <label className="block text-xs font-medium text-charcoal-700 mb-1">Email</label>
              <input
                required
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-charcoal-200 bg-cream-50 text-sm focus:outline-none focus:border-forest-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-charcoal-700 mb-1">
                Password (min 8 chars)
              </label>
              <input
                required
                minLength={8}
                type="password"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-charcoal-200 bg-cream-50 text-sm focus:outline-none focus:border-forest-500"
              />
            </div>

            <button
              disabled={submitting}
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-forest-600 text-cream-50 text-sm font-medium hover:bg-forest-700 disabled:opacity-60 transition-colors"
            >
              {submitting ? 'Creating account...' : 'Create account'}
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <p className="mt-6 text-center text-xs text-charcoal-500">
            Already have an account?{' '}
            <Link to="/login" className="font-semibold text-forest-700 hover:underline">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}
