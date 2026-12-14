export type UserRole = 'customer' | 'staff' | 'business_owner' | 'admin'
export type QueueStatus = 'active' | 'paused' | 'closed'
export type TokenStatus = 'waiting' | 'called' | 'serving' | 'completed' | 'cancelled' | 'skipped'

export interface User {
  id: number
  email: string
  full_name: string
  phone?: string | null
  role: UserRole
  is_active: boolean
  created_at: string
  business_id?: number | null
}

export interface AuthResponse {
  access_token: string
  token_type: string
  expires_in: number
  user: User
}

export interface Business {
  id: number
  owner_id: number
  name: string
  slug: string
  category: string
  description?: string | null
  address?: string | null
  phone?: string | null
  timezone: string
  is_active: boolean
  created_at: string
}

export interface BusinessSettings {
  id: number
  business_id: number
  allow_guest_join: boolean
  max_queue_size: number
  default_service_minutes: number
  auto_skip_minutes: number
  long_wait_threshold_multiplier: number
}

export interface Service {
  id: number
  business_id: number
  name: string
  description?: string | null
  code_prefix: string
  estimated_minutes: number
  is_active: boolean
  created_at: string
}

export interface Counter {
  id: number
  business_id: number
  name: string
  counter_number: string
  is_open: boolean
  created_at: string
}

export interface StaffMember {
  id: number
  business_id: number
  user_id: number
  email: string
  full_name: string
  phone?: string | null
  counter_id?: number | null
  counter_name?: string | null
  title: string
  is_active: boolean
  created_at: string
}

export interface QueueItem {
  id: number
  business_id: number
  service_id: number
  service_name?: string | null
  service_prefix?: string | null
  default_counter_id?: number | null
  name: string
  public_code: string
  status: QueueStatus
  max_capacity: number
  current_sequence: number
  waiting_count: number
  serving_token?: string | null
  estimated_wait_minutes: number
  created_at: string
}

export interface QueueToken {
  id: number
  queue_id: number
  business_id: number
  counter_id?: number | null
  counter_name?: string | null
  token_number: string
  tracking_token: string
  customer_name: string
  customer_phone?: string | null
  notes?: string | null
  status: TokenStatus
  position: number
  people_ahead: number
  estimated_wait_minutes: number
  joined_at: string
  called_at?: string | null
  served_at?: string | null
  completed_at?: string | null
  cancelled_at?: string | null
}

export interface PublicQueueInfo {
  queue_id: number
  public_code: string
  queue_name: string
  status: QueueStatus
  business_id: number
  business_name: string
  business_category: string
  business_address?: string | null
  service_name: string
  service_estimated_minutes: number
  waiting_count: number
  currently_serving_token?: string | null
  estimated_wait_minutes: number
  allow_guest_join: boolean
}

export interface PublicTokenTracking {
  tracking_token: string
  token_number: string
  status: TokenStatus
  customer_name: string
  position: number
  people_ahead: number
  currently_serving_token?: string | null
  estimated_wait_minutes: number
  progress_percent: number
  counter_name?: string | null
  queue_id: number
  queue_name: string
  queue_status: QueueStatus
  public_code: string
  business_name: string
  business_category: string
  business_address?: string | null
  joined_at: string
  called_at?: string | null
  served_at?: string | null
  completed_at?: string | null
  is_long_wait: boolean
}

export interface AnalyticsSummary {
  business_id: number
  period_days: number
  total_tokens_issued: number
  total_customers_served: number
  average_wait_minutes: number
  average_service_minutes: number
  abandonment_rate_percent: number
  peak_hour_label?: string | null
  peak_hours: { hour: number; label: string; count: number }[]
  daily_trends: {
    date: string
    issued: number
    served: number
    cancelled: number
    skipped: number
    avg_wait_minutes: number
  }[]
  counter_performance: {
    counter_id: number
    counter_name: string
    served_count: number
    avg_service_minutes: number
  }[]
}

export interface IntelligenceReport {
  business_id: number
  estimated_avg_service_minutes: number
  estimated_avg_wait_minutes: number
  service_efficiency_percent: number
  active_waiting_count: number
  open_counters_count: number
  peak_hour_label?: string | null
  long_wait_alerts: {
    token_id: number
    token_number: string
    queue_name: string
    customer_name: string
    waiting_minutes: number
    threshold_minutes: number
  }[]
  daily_comparison: {
    today_served: number
    yesterday_served: number
    served_delta_percent: number
    today_avg_wait_minutes: number
    yesterday_avg_wait_minutes: number
  }
  recommendations: string[]
}
