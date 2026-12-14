import { useState, type ReactNode } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  BarChart3,
  Building2,
  ClipboardList,
  LogOut,
  Menu,
  QrCode,
  Sparkles,
  Users,
  X,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { BrandMark } from '../components/ui/Primitives'

export function DashboardLayout({
  title,
  subtitle,
  children,
}: {
  title: string
  subtitle?: string
  children: ReactNode
}) {
  const { user, logout } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const [mobileOpen, setMobileOpen] = useState(false)

  const navItems = [
    ...(user?.role === 'business_owner' || user?.role === 'admin'
      ? [
          { label: 'Overview', to: '/dashboard', icon: Building2 },
          { label: 'Staff Desk', to: '/staff', icon: ClipboardList },
          { label: 'QR Codes', to: '/dashboard/qr', icon: QrCode },
          { label: 'Intelligence', to: '/dashboard/intelligence', icon: Sparkles },
          { label: 'Analytics', to: '/dashboard/analytics', icon: BarChart3 },
          { label: 'Team & Counters', to: '/dashboard/team', icon: Users },
        ]
      : [{ label: 'Staff Desk', to: '/staff', icon: ClipboardList }]),
  ]

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  return (
    <div className="min-h-screen bg-cream-50 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col border-r border-charcoal-100 bg-cream-50 px-4 py-6 no-print">
        <Link to="/" className="px-2 mb-8">
          <BrandMark />
        </Link>

        <nav className="flex-1 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon
            const active = location.pathname === item.to
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                  active
                    ? 'bg-forest-600 text-cream-50 shadow-subtle'
                    : 'text-charcoal-600 hover:bg-cream-100 hover:text-charcoal-900'
                }`}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </Link>
            )
          })}
        </nav>

        <div className="pt-4 border-t border-charcoal-100">
          <div className="px-3 py-2">
            <p className="text-xs font-medium text-charcoal-900 truncate">{user?.full_name}</p>
            <p className="text-xs text-charcoal-400 truncate capitalize">
              {user?.role.replace('_', ' ')}
            </p>
          </div>
          <button
            onClick={handleLogout}
            className="mt-2 w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-medium text-charcoal-600 hover:bg-cream-100 hover:text-charcoal-900 transition-colors"
          >
            <LogOut className="h-4 w-4" />
            Sign out
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-charcoal-900/30" onClick={() => setMobileOpen(false)} />
          <div className="relative w-72 max-w-full bg-cream-50 h-full p-5 flex flex-col border-r border-charcoal-100">
            <div className="flex items-center justify-between mb-6">
              <BrandMark />
              <button onClick={() => setMobileOpen(false)} className="p-1.5 rounded-lg hover:bg-cream-100">
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon
                const active = location.pathname === item.to
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    onClick={() => setMobileOpen(false)}
                    className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium ${
                      active
                        ? 'bg-forest-600 text-cream-50'
                        : 'text-charcoal-600 hover:bg-cream-100'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </Link>
                )
              })}
            </nav>
            <button
              onClick={handleLogout}
              className="mt-4 flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-medium text-charcoal-600 hover:bg-cream-100"
            >
              <LogOut className="h-4 w-4" />
              Sign out
            </button>
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 bg-cream-50/90 backdrop-blur border-b border-charcoal-100 px-4 sm:px-8 py-4 flex items-center justify-between no-print">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-xl border border-charcoal-100 bg-white text-charcoal-700"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <h1 className="font-display text-xl sm:text-2xl text-charcoal-900">{title}</h1>
              {subtitle && <p className="text-xs sm:text-sm text-charcoal-500">{subtitle}</p>}
            </div>
          </div>
          <Link
            to="/"
            className="text-xs font-medium text-charcoal-500 hover:text-forest-600 transition-colors"
          >
            Public Site
          </Link>
        </header>

        <main className="flex-1 p-4 sm:p-8 max-w-7xl w-full mx-auto">{children}</main>
      </div>
    </div>
  )
}
