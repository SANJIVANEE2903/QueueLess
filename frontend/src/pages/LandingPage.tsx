import { useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  ArrowRight,
  BarChart3,
  Building2,
  Check,
  ChevronDown,
  Clock,
  GraduationCap,
  Landmark,
  QrCode,
  Scissors,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Stethoscope,
  Utensils,
} from 'lucide-react'
import { BrandMark } from '../components/ui/Primitives'
import { useAuth } from '../context/AuthContext'

const USE_CASES = [
  { icon: Stethoscope, title: 'Hospitals & Clinics', desc: 'Reduce crowded waiting rooms with department-specific digital tokens.' },
  { icon: Utensils, title: 'Restaurants & Cafés', desc: 'Let diners browse nearby while tracking their table position live.' },
  { icon: Scissors, title: 'Salons & Spas', desc: 'Match guests to stylists and send timely call-in alerts.' },
  { icon: Landmark, title: 'Banks & Service Centers', desc: 'Route teller and advisory requests across multiple counters.' },
  { icon: GraduationCap, title: 'Educational Institutions', desc: 'Streamline admissions, registrar, and financial aid desks.' },
  { icon: Building2, title: 'Government Counters', desc: 'Bring transparent, auditable queue order to public services.' },
]

const FAQS = [
  {
    q: 'Do customers need to download an app or create an account?',
    a: 'No. Customers simply scan your counter or service QR code with their phone camera, enter their name, and immediately receive a live tracking link.',
  },
  {
    q: 'How does QueueLess handle unstable mobile networks?',
    a: 'Live tracking uses WebSockets for instant updates and automatically falls back to smart HTTP polling whenever a connection drops.',
  },
  {
    q: 'How are wait-time estimates calculated?',
    a: 'QueueLess computes rolling historical service durations from completed tokens and divides by your currently open counters—no black-box guesswork.',
  },
  {
    q: 'Can multiple staff members operate counters at the same time?',
    a: 'Yes. Token generation uses concurrency-safe locking so simultaneous joins and counter calls never collide or duplicate.',
  },
]

export default function LandingPage() {
  const { user } = useAuth()
  const [openFaq, setOpenFaq] = useState<number | null>(0)
  const [contactSent, setContactSent] = useState(false)
  const [contactForm, setContactForm] = useState({ name: '', email: '', message: '' })

  const dashboardPath =
    user?.role === 'staff' ? '/staff' : user?.role === 'business_owner' ? '/dashboard' : '/login'

  return (
    <div className="min-h-screen bg-cream-50 text-charcoal-800">
      {/* Header */}
      <header className="sticky top-0 z-40 bg-cream-50/90 backdrop-blur border-b border-charcoal-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <Link to="/">
            <BrandMark />
          </Link>
          <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-charcoal-600">
            <a href="#how-it-works" className="hover:text-forest-600 transition-colors">
              How it works
            </a>
            <a href="#features" className="hover:text-forest-600 transition-colors">
              Features
            </a>
            <a href="#use-cases" className="hover:text-forest-600 transition-colors">
              Use cases
            </a>
            <a href="#pricing" className="hover:text-forest-600 transition-colors">
              Pricing
            </a>
            <a href="#faq" className="hover:text-forest-600 transition-colors">
              FAQ
            </a>
          </nav>
          <div className="flex items-center gap-3">
            {user ? (
              <Link
                to={dashboardPath}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-forest-600 text-cream-50 text-sm font-medium hover:bg-forest-700 transition-colors"
              >
                Open Workspace
                <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="px-3.5 py-2 rounded-xl text-sm font-medium text-charcoal-700 hover:bg-cream-100 transition-colors"
                >
                  Sign in
                </Link>
                <Link
                  to="/register"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-forest-600 text-cream-50 text-sm font-medium hover:bg-forest-700 transition-colors shadow-subtle"
                >
                  Start free
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="pt-16 pb-20 sm:pt-24 sm:pb-28 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
        <div className="grid lg:grid-cols-12 gap-12 items-center">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            className="lg:col-span-7"
          >
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-medium bg-forest-50 text-forest-700 border border-forest-200">
              <Sparkles className="h-3.5 w-3.5" />
              QR-first digital queue platform
            </span>
            <h1 className="mt-5 font-display text-4xl sm:text-5xl lg:text-6xl text-charcoal-900 leading-[1.08] tracking-tight">
              Eliminate physical waiting lines with calm, live digital queues.
            </h1>
            <p className="mt-5 text-base sm:text-lg text-charcoal-600 max-w-2xl leading-relaxed">
              Customers scan a QR code, receive a real-time token without installing an app, and wait
              wherever they are comfortable. Your team manages counters, wait estimates, and service
              analytics from one clean workspace.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Link
                to="/register"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-forest-600 text-cream-50 font-medium text-sm hover:bg-forest-700 transition-colors shadow-card"
              >
                Create business workspace
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/q/willow-a"
                className="inline-flex items-center gap-2 px-5 py-3.5 rounded-xl bg-white border border-charcoal-200 text-charcoal-800 font-medium text-sm hover:bg-cream-100 transition-colors"
              >
                <QrCode className="h-4 w-4 text-forest-600" />
                Try live customer queue
              </Link>
            </div>
            <div className="mt-8 flex flex-wrap items-center gap-6 text-xs text-charcoal-500">
              <span className="inline-flex items-center gap-1.5">
                <Check className="h-4 w-4 text-forest-600" /> No app download for guests
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Check className="h-4 w-4 text-forest-600" /> Real-time WebSocket updates
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Check className="h-4 w-4 text-forest-600" /> Printable counter QR sheets
              </span>
            </div>
          </motion.div>

          {/* Editorial Live Token Preview Card */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.1 }}
            className="lg:col-span-5"
          >
            <div className="bg-white border border-charcoal-100 rounded-3xl p-6 sm:p-8 shadow-card">
              <div className="flex items-center justify-between pb-5 border-b border-charcoal-100">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wider text-charcoal-400">
                    Willowbrook Clinic
                  </p>
                  <p className="text-base font-semibold text-charcoal-900 mt-0.5">
                    General Consultation
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-forest-50 text-forest-700 border border-forest-200">
                  <span className="h-1.5 w-1.5 rounded-full bg-forest-500 animate-pulse" />
                  Live
                </span>
              </div>

              <div className="my-6 bg-cream-50 border border-cream-200 rounded-2xl p-6 text-center">
                <p className="text-xs font-medium uppercase tracking-widest text-charcoal-400">
                  Your Token
                </p>
                <p className="mt-1 font-mono text-5xl font-semibold text-forest-700 tracking-tight">
                  A-014
                </p>
                <p className="mt-2 text-xs text-charcoal-500">
                  Currently serving <span className="font-mono font-semibold text-charcoal-800">A-011</span> at Reception Desk A
                </p>
              </div>

              <div className="grid grid-cols-3 gap-3 text-center">
                <div className="p-3 rounded-xl bg-cream-50 border border-charcoal-100">
                  <p className="text-xs text-charcoal-400">Position</p>
                  <p className="mt-1 text-lg font-semibold text-charcoal-900">#3</p>
                </div>
                <div className="p-3 rounded-xl bg-cream-50 border border-charcoal-100">
                  <p className="text-xs text-charcoal-400">Ahead</p>
                  <p className="mt-1 text-lg font-semibold text-charcoal-900">2</p>
                </div>
                <div className="p-3 rounded-xl bg-cream-50 border border-charcoal-100">
                  <p className="text-xs text-charcoal-400">Est. Wait</p>
                  <p className="mt-1 text-lg font-semibold text-forest-700">~14m</p>
                </div>
              </div>

              <div className="mt-6">
                <div className="flex justify-between text-xs text-charcoal-500 mb-1.5">
                  <span>Queue progress</span>
                  <span>68%</span>
                </div>
                <div className="h-2 rounded-full bg-cream-200 overflow-hidden">
                  <div className="h-full w-[68%] rounded-full bg-forest-600" />
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="py-20 bg-cream-100/60 border-y border-charcoal-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-widest text-forest-700">
              How it works
            </p>
            <h2 className="mt-2 font-display text-3xl sm:text-4xl text-charcoal-900">
              Three steps from crowded lobby to calm service.
            </h2>
          </div>
          <div className="mt-12 grid md:grid-cols-3 gap-6">
            {[
              {
                step: '01',
                icon: QrCode,
                title: 'Print & display your QR',
                desc: 'Create services and counters in minutes. Download or print high-contrast QR posters for your entrance.',
              },
              {
                step: '02',
                icon: Smartphone,
                title: 'Guests scan & join',
                desc: 'Customers scan with any camera, enter their name, and get a unique token with live wait estimates.',
              },
              {
                step: '03',
                icon: Clock,
                title: 'Staff call & serve live',
                desc: 'Staff call, serve, skip, or recall tokens from their desk while customers see updates instantly.',
              },
            ].map((item) => {
              const Icon = item.icon
              return (
                <div
                  key={item.step}
                  className="bg-white border border-charcoal-100 rounded-2xl p-7 shadow-subtle"
                >
                  <div className="flex items-center justify-between">
                    <span className="h-10 w-10 rounded-xl bg-forest-50 text-forest-700 flex items-center justify-center">
                      <Icon className="h-5 w-5" />
                    </span>
                    <span className="font-mono text-xs text-charcoal-400">{item.step}</span>
                  </div>
                  <h3 className="mt-5 text-lg font-semibold text-charcoal-900">{item.title}</h3>
                  <p className="mt-2 text-sm text-charcoal-600 leading-relaxed">{item.desc}</p>
                </div>
              )
            })}
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="py-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-widest text-forest-700">
            Capabilities
          </p>
          <h2 className="mt-2 font-display text-3xl sm:text-4xl text-charcoal-900">
            Built for real-world operational reliability.
          </h2>
        </div>
        <div className="mt-12 grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {[
            {
              icon: ShieldCheck,
              title: 'Concurrency-safe tokens',
              desc: 'Atomic sequence locking prevents duplicate tokens even when dozens of guests scan at once.',
            },
            {
              icon: Sparkles,
              title: 'Explainable queue intelligence',
              desc: 'Wait estimates, long-wait anomaly alerts, peak-hour detection, and staffing tips from real data.',
            },
            {
              icon: BarChart3,
              title: 'Live operational analytics',
              desc: 'Track served volume, average wait, abandonment rate, and counter throughput over 7–90 days.',
            },
            {
              icon: QrCode,
              title: 'Multi-service QR management',
              desc: 'Separate queues for each department with downloadable PNGs and print-ready counter sheets.',
            },
            {
              icon: Clock,
              title: 'WebSockets + polling fallback',
              desc: 'Instant browser updates with automatic reconnection and HTTP polling fallback.',
            },
            {
              icon: Building2,
              title: 'Multi-tenant isolation',
              desc: 'Role-based access for owners, staff, and customers with complete business data isolation.',
            },
          ].map((feat) => {
            const Icon = feat.icon
            return (
              <div
                key={feat.title}
                className="p-6 rounded-2xl bg-white border border-charcoal-100 shadow-subtle"
              >
                <Icon className="h-5 w-5 text-forest-600" />
                <h3 className="mt-4 text-base font-semibold text-charcoal-900">{feat.title}</h3>
                <p className="mt-1.5 text-sm text-charcoal-600 leading-relaxed">{feat.desc}</p>
              </div>
            )
          })}
        </div>
      </section>

      {/* Use cases */}
      <section id="use-cases" className="py-20 bg-cream-100/60 border-y border-charcoal-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-widest text-forest-700">
              Industries
            </p>
            <h2 className="mt-2 font-display text-3xl sm:text-4xl text-charcoal-900">
              Designed for every service counter.
            </h2>
          </div>
          <div className="mt-12 grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {USE_CASES.map((u) => {
              const Icon = u.icon
              return (
                <div
                  key={u.title}
                  className="bg-white border border-charcoal-100 rounded-2xl p-6 flex items-start gap-4"
                >
                  <div className="h-10 w-10 shrink-0 rounded-xl bg-forest-50 text-forest-700 flex items-center justify-center">
                    <Icon className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-semibold text-charcoal-900">{u.title}</h3>
                    <p className="mt-1 text-sm text-charcoal-600">{u.desc}</p>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="py-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto">
          <p className="text-xs font-semibold uppercase tracking-widest text-forest-700">Pricing</p>
          <h2 className="mt-2 font-display text-3xl sm:text-4xl text-charcoal-900">
            Transparent plans that scale with your counters.
          </h2>
        </div>
        <div className="mt-12 grid md:grid-cols-3 gap-6">
          {[
            {
              name: 'Starter',
              price: '$0',
              period: 'forever',
              desc: 'Ideal for single-counter cafés, salons, and clinics.',
              features: ['1 active queue', 'Unlimited guest QR scans', 'Live WebSocket tracking'],
              cta: 'Start free',
              featured: false,
            },
            {
              name: 'Growth',
              price: '$29',
              period: '/month',
              desc: 'For busy clinics and multi-counter service centers.',
              features: [
                'Up to 10 queues & counters',
                'Staff role accounts',
                'Smart wait intelligence & analytics',
              ],
              cta: 'Get started',
              featured: true,
            },
            {
              name: 'Enterprise',
              price: 'Custom',
              period: '',
              desc: 'Multi-branch hospitals, banks, and public agencies.',
              features: [
                'Unlimited branches & staff',
                'Full audit event exports',
                'Dedicated deployment support',
              ],
              cta: 'Contact team',
              featured: false,
            },
          ].map((tier) => (
            <div
              key={tier.name}
              className={`rounded-2xl p-7 border flex flex-col ${
                tier.featured
                  ? 'bg-forest-700 text-cream-50 border-forest-800 shadow-card'
                  : 'bg-white text-charcoal-800 border-charcoal-100 shadow-subtle'
              }`}
            >
              <p className="text-sm font-semibold">{tier.name}</p>
              <div className="mt-3 flex items-baseline gap-1">
                <span className="font-display text-4xl">{tier.price}</span>
                <span className={`text-xs ${tier.featured ? 'text-forest-100' : 'text-charcoal-400'}`}>
                  {tier.period}
                </span>
              </div>
              <p className={`mt-2 text-sm ${tier.featured ? 'text-forest-100' : 'text-charcoal-600'}`}>
                {tier.desc}
              </p>
              <ul className="mt-6 space-y-2.5 flex-1">
                {tier.features.map((f) => (
                  <li key={f} className="flex items-center gap-2 text-sm">
                    <Check
                      className={`h-4 w-4 ${tier.featured ? 'text-forest-200' : 'text-forest-600'}`}
                    />
                    {f}
                  </li>
                ))}
              </ul>
              <Link
                to="/register"
                className={`mt-8 text-center py-2.5 px-4 rounded-xl text-sm font-medium transition-colors ${
                  tier.featured
                    ? 'bg-cream-50 text-forest-800 hover:bg-cream-100'
                    : 'bg-forest-600 text-cream-50 hover:bg-forest-700'
                }`}
              >
                {tier.cta}
              </Link>
            </div>
          ))}
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="py-20 bg-cream-100/60 border-y border-charcoal-100">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
          <h2 className="font-display text-3xl text-charcoal-900 text-center">
            Frequently asked questions
          </h2>
          <div className="mt-10 space-y-3">
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx
              return (
                <div
                  key={item.q}
                  className="bg-white border border-charcoal-100 rounded-2xl overflow-hidden"
                >
                  <button
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="w-full px-6 py-4 text-left flex items-center justify-between gap-4 font-medium text-charcoal-900 text-sm sm:text-base"
                  >
                    {item.q}
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-charcoal-400 transition-transform ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-6 pb-5 text-sm text-charcoal-600 leading-relaxed">
                      {item.a}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      </section>

      {/* Contact */}
      <section id="contact" className="py-20 max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-white border border-charcoal-100 rounded-3xl p-8 sm:p-10 shadow-card">
          <h2 className="font-display text-2xl sm:text-3xl text-charcoal-900">
            Questions about deploying QueueLess?
          </h2>
          <p className="mt-2 text-sm text-charcoal-600">
            Send us a note and we will help you configure your counters and QR stations.
          </p>
          {contactSent ? (
            <div className="mt-6 p-4 rounded-xl bg-forest-50 border border-forest-200 text-forest-800 text-sm">
              Thank you, {contactForm.name || 'friend'}! Your message has been recorded.
            </div>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault()
                setContactSent(true)
              }}
              className="mt-6 space-y-4"
            >
              <div className="grid sm:grid-cols-2 gap-4">
                <input
                  required
                  type="text"
                  placeholder="Your name"
                  value={contactForm.name}
                  onChange={(e) => setContactForm({ ...contactForm, name: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-xl border border-charcoal-200 bg-cream-50 text-sm focus:outline-none focus:border-forest-500"
                />
                <input
                  required
                  type="email"
                  placeholder="Work email"
                  value={contactForm.email}
                  onChange={(e) => setContactForm({ ...contactForm, email: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-xl border border-charcoal-200 bg-cream-50 text-sm focus:outline-none focus:border-forest-500"
                />
              </div>
              <textarea
                required
                rows={3}
                placeholder="Tell us about your counters and daily visitor volume..."
                value={contactForm.message}
                onChange={(e) => setContactForm({ ...contactForm, message: e.target.value })}
                className="w-full px-4 py-2.5 rounded-xl border border-charcoal-200 bg-cream-50 text-sm focus:outline-none focus:border-forest-500"
              />
              <button
                type="submit"
                className="px-6 py-2.5 rounded-xl bg-forest-600 text-cream-50 text-sm font-medium hover:bg-forest-700 transition-colors"
              >
                Send message
              </button>
            </form>
          )}
        </div>
      </section>

      <footer className="border-t border-charcoal-100 py-8 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-charcoal-500">
        <BrandMark />
        <p>© {new Date().getFullYear()} QueueLess. Built for calm, human-centered waiting.</p>
      </footer>
    </div>
  )
}
