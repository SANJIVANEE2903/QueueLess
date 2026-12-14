from typing import Optional

from pydantic import BaseModel


class HourlyVolumePoint(BaseModel):
    hour: int
    label: str
    count: int


class DailyTrendPoint(BaseModel):
    date: str
    issued: int
    served: int
    cancelled: int
    skipped: int
    avg_wait_minutes: float


class CounterPerformancePoint(BaseModel):
    counter_id: int
    counter_name: str
    served_count: int
    avg_service_minutes: float


class AnalyticsSummaryResponse(BaseModel):
    business_id: int
    period_days: int
    total_tokens_issued: int
    total_customers_served: int
    average_wait_minutes: float
    average_service_minutes: float
    abandonment_rate_percent: float
    peak_hour_label: Optional[str] = None
    peak_hours: list[HourlyVolumePoint]
    daily_trends: list[DailyTrendPoint]
    counter_performance: list[CounterPerformancePoint]


class LongWaitAlert(BaseModel):
    token_id: int
    token_number: str
    queue_name: str
    customer_name: str
    waiting_minutes: float
    threshold_minutes: float


class DailyComparison(BaseModel):
    today_served: int
    yesterday_served: int
    served_delta_percent: float
    today_avg_wait_minutes: float
    yesterday_avg_wait_minutes: float


class IntelligenceReportResponse(BaseModel):
    business_id: int
    estimated_avg_service_minutes: float
    estimated_avg_wait_minutes: float
    service_efficiency_percent: float
    active_waiting_count: int
    open_counters_count: int
    peak_hour_label: Optional[str] = None
    long_wait_alerts: list[LongWaitAlert]
    daily_comparison: DailyComparison
    recommendations: list[str]
