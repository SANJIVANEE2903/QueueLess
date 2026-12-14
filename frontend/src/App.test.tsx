import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import App from './App'
import { AuthProvider } from './context/AuthContext'

function renderAt(path: string) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={[path]}>
        <AuthProvider>
          <App />
        </AuthProvider>
      </MemoryRouter>
    </QueryClientProvider>
  )
}

describe('QueueLess Frontend Routes', () => {
  it('renders landing page hero and navigation', () => {
    renderAt('/')
    expect(
      screen.getByRole('heading', { name: /Eliminate physical waiting lines/i })
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Try live customer queue/i })).toBeInTheDocument()
  })

  it('renders login page with demo fill buttons', () => {
    renderAt('/login')
    expect(screen.getByRole('heading', { name: /Welcome back/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Fill Demo Owner/i })).toBeInTheDocument()
  })

  it('renders registration page with business and customer tabs', () => {
    renderAt('/register')
    expect(screen.getByRole('heading', { name: /Create your account/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Business Owner/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Customer/i })).toBeInTheDocument()
  })
})
