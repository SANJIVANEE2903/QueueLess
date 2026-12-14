import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { BrandMark } from '../components/ui/Primitives'
import { useAuth } from '../context/AuthContext'
import { ApiError } from '../services/api'

export default function LoginPage() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      const res = await login(email, password)
      if (res.user.role === 'staff') {
        navigate('/staff')
      } else if (res.user.role === 'business_owner' || res.user.role === 'admin') {
        navigate('/dashboard')
      } else {
        navigate('/')
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to sign in')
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
        <h1 className="mt-6 font-display text-3xl text-charcoal-900">Welcome back</h1>
        <p className="mt-2 text-sm text-charcoal-500">
          Sign in to manage queues, counters, or track your visits.
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white border border-charcoal-100 rounded-2xl p-8 shadow-card">
          {error && (
            <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-charcoal-700 mb-1.5">Email</label>
              <input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@business.com"
                className="w-full px-3.5 py-2.5 rounded-xl border border-charcoal-200 bg-cream-50 text-sm focus:outline-none focus:border-forest-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-charcoal-700 mb-1.5">Password</label>
              <input
                required
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-3.5 py-2.5 rounded-xl border border-charcoal-200 bg-cream-50 text-sm focus:outline-none focus:border-forest-500"
              />
            </div>

            <button
              disabled={submitting}
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-forest-600 text-cream-50 text-sm font-medium hover:bg-forest-700 disabled:opacity-60 transition-colors"
            >
              {submitting ? 'Signing in...' : 'Sign in'}
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-charcoal-100">
            <p className="text-xs text-charcoal-400 mb-2.5">Demo credentials (after seeding DB):</p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setEmail('owner@willowbrook.demo')
                  setPassword('DemoOwner123!')
                }}
                className="px-3 py-2 rounded-xl border border-charcoal-200 bg-cream-50 text-xs font-medium text-charcoal-700 hover:bg-cream-100"
              >
                Fill Demo Owner
              </button>
              <button
                type="button"
                onClick={() => {
                  setEmail('staff@willowbrook.demo')
                  setPassword('DemoStaff123!')
                }}
                className="px-3 py-2 rounded-xl border border-charcoal-200 bg-cream-50 text-xs font-medium text-charcoal-700 hover:bg-cream-100"
              >
                Fill Demo Staff
              </button>
            </div>
          </div>

          <p className="mt-6 text-center text-xs text-charcoal-500">
            New to QueueLess?{' '}
            <Link to="/register" className="font-semibold text-forest-700 hover:underline">
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}
