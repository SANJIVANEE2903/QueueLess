import type {
  AnalyticsSummary,
  AuthResponse,
  Business,
  BusinessSettings,
  Counter,
  IntelligenceReport,
  PublicQueueInfo,
  PublicTokenTracking,
  QueueItem,
  QueueToken,
  Service,
  StaffMember,
  User,
} from '../types/api'

const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api/v1'
const TOKEN_KEY = 'queueless_access_token'

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY)
}

export function setStoredToken(token: string | null): void {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token)
  } else {
    localStorage.removeItem(TOKEN_KEY)
  }
}

export class ApiError extends Error {
  status: number
  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken()
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`
  }

  const res = await fetch(`${API_BASE}${path}`, { ...options, headers })
  if (!res.ok) {
    let detail = `Request failed (${res.status})`
    try {
      const errBody = await res.json()
      if (typeof errBody?.detail === 'string') {
        detail = errBody.detail
      } else if (Array.isArray(errBody?.detail) && errBody.detail[0]?.msg) {
        detail = errBody.detail[0].msg
      }
    } catch {
      // keep default message
    }
    throw new ApiError(detail, res.status)
  }
  return res.json() as Promise<T>
}

export const api = {
  // Auth
  login: (payload: { email: string; password: string }) =>
    request<AuthResponse>('/auth/login', { method: 'POST', body: JSON.stringify(payload) }),
  registerCustomer: (payload: {
    email: string
    password: string
    full_name: string
    phone?: string
  }) => request<AuthResponse>('/auth/register', { method: 'POST', body: JSON.stringify(payload) }),
  registerBusiness: (payload: {
    email: string
    password: string
    full_name: string
    phone?: string
    business_name: string
    category: string
    address?: string
  }) =>
    request<AuthResponse>('/auth/register-business', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getMe: () => request<User>('/auth/me'),

  // Business Management
  getBusiness: (businessId: number) => request<Business>(`/businesses/${businessId}`),
  updateBusiness: (businessId: number, payload: Partial<Business>) =>
    request<Business>(`/businesses/${businessId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  getSettings: (businessId: number) =>
    request<BusinessSettings>(`/businesses/${businessId}/settings`),
  updateSettings: (businessId: number, payload: Partial<BusinessSettings>) =>
    request<BusinessSettings>(`/businesses/${businessId}/settings`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  listServices: (businessId: number) => request<Service[]>(`/businesses/${businessId}/services`),
  createService: (
    businessId: number,
    payload: { name: string; description?: string; code_prefix: string; estimated_minutes: number }
  ) =>
    request<Service>(`/businesses/${businessId}/services`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  listCounters: (businessId: number) => request<Counter[]>(`/businesses/${businessId}/counters`),
  createCounter: (businessId: number, payload: { name: string; counter_number: string }) =>
    request<Counter>(`/businesses/${businessId}/counters`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  toggleCounter: (businessId: number, counterId: number, is_open: boolean) =>
    request<Counter>(`/businesses/${businessId}/counters/${counterId}`, {
      method: 'PATCH',
      body: JSON.stringify({ is_open }),
    }),
  listStaff: (businessId: number) => request<StaffMember[]>(`/businesses/${businessId}/staff`),
  createStaff: (
    businessId: number,
    payload: {
      email: string
      full_name: string
      password: string
      title: string
      counter_id?: number | null
    }
  ) =>
    request<StaffMember>(`/businesses/${businessId}/staff`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Queues & Staff Operations
  listQueues: (businessId: number) => request<QueueItem[]>(`/businesses/${businessId}/queues`),
  createQueue: (
    businessId: number,
    payload: { service_id: number; default_counter_id?: number | null; name: string; max_capacity?: number }
  ) =>
    request<QueueItem>(`/businesses/${businessId}/queues`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  pauseQueue: (businessId: number, queueId: number) =>
    request<QueueItem>(`/businesses/${businessId}/queues/${queueId}/pause`, { method: 'POST' }),
  resumeQueue: (businessId: number, queueId: number) =>
    request<QueueItem>(`/businesses/${businessId}/queues/${queueId}/resume`, { method: 'POST' }),
  listQueueTokens: (businessId: number, queueId: number) =>
    request<QueueToken[]>(`/businesses/${businessId}/queues/${queueId}/tokens`),
  callNext: (businessId: number, queueId: number, counter_id?: number | null) =>
    request<QueueToken>(`/businesses/${businessId}/queues/${queueId}/call-next`, {
      method: 'POST',
      body: JSON.stringify(counter_id ? { counter_id } : {}),
    }),
  tokenAction: (
    businessId: number,
    queueId: number,
    tokenId: number,
    action: 'serve' | 'complete' | 'skip' | 'recall' | 'cancel'
  ) =>
    request<QueueToken>(`/businesses/${businessId}/queues/${queueId}/tokens/${tokenId}/${action}`, {
      method: 'POST',
    }),
  getQrUrl: (businessId: number, queueId: number) =>
    `${API_BASE}/businesses/${businessId}/queues/${queueId}/qr`,

  // Analytics & Intelligence
  getAnalytics: (businessId: number, days = 7) =>
    request<AnalyticsSummary>(`/businesses/${businessId}/analytics?days=${days}`),
  getIntelligence: (businessId: number) =>
    request<IntelligenceReport>(`/businesses/${businessId}/intelligence`),

  // Public
  getPublicQueue: (publicCode: string) => request<PublicQueueInfo>(`/public/queues/${publicCode}`),
  joinPublicQueue: (
    publicCode: string,
    payload: { customer_name: string; customer_phone?: string; notes?: string; guest_session_key?: string }
  ) =>
    request<PublicTokenTracking>(`/public/queues/${publicCode}/join`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getTokenTracking: (trackingToken: string) =>
    request<PublicTokenTracking>(`/public/tokens/${trackingToken}`),
  leaveQueue: (trackingToken: string) =>
    request<PublicTokenTracking>(`/public/tokens/${trackingToken}/cancel`, { method: 'POST' }),
}
