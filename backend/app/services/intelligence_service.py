from collections import defaultdict
from datetime import datetime, timedelta, timezone
from typing import Optional

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.business import BusinessSettings, Counter
from app.models.enums import TokenStatus
from app.models.queue import Queue, QueueToken
from app.schemas.analytics import (
    AnalyticsSummaryResponse,
    CounterPerformancePoint,
    DailyComparison,
    DailyTrendPoint,
    HourlyVolumePoint,
    IntelligenceReportResponse,
    LongWaitAlert,
)


def _as_utc(dt: datetime) -> datetime:
    return dt.replace(tzinfo=timezone.utc) if dt.tzinfo is None else dt


def _wait_minutes(tok: QueueToken) -> Optional[float]:
    end = tok.served_at or tok.called_at
    if not end:
        return None
    diff = (_as_utc(end) - _as_utc(tok.joined_at)).total_seconds() / 60.0
    return max(0.0, diff) if diff <= 480.0 else None


def _service_minutes(tok: QueueToken) -> Optional[float]:
    if not tok.served_at or not tok.completed_at:
        return None
    diff = (_as_utc(tok.completed_at) - _as_utc(tok.served_at)).total_seconds() / 60.0
    return max(0.25, diff) if diff <= 240.0 else None


def compute_analytics_summary(db: Session, business_id: int, days: int = 7) -> AnalyticsSummaryResponse:
    now = datetime.now(timezone.utc)
    cutoff = now - timedelta(days=days)

    tokens = list(
        db.scalars(
            select(QueueToken).where(
                QueueToken.business_id == business_id,
                QueueToken.joined_at >= cutoff,
            )
        )
    )

    total_issued = len(tokens)
    served_tokens = [t for t in tokens if t.status == TokenStatus.COMPLETED]
    cancelled_tokens = [t for t in tokens if t.status == TokenStatus.CANCELLED]
    skipped_tokens = [t for t in tokens if t.status == TokenStatus.SKIPPED]

    wait_vals = [w for t in tokens if (w := _wait_minutes(t)) is not None]
    svc_vals = [s for t in served_tokens if (s := _service_minutes(t)) is not None]

    avg_wait = round(sum(wait_vals) / len(wait_vals), 1) if wait_vals else 0.0
    avg_service = round(sum(svc_vals) / len(svc_vals), 1) if svc_vals else 0.0

    terminal_count = len(served_tokens) + len(cancelled_tokens) + len(skipped_tokens)
    abandonment_rate = (
        round(((len(cancelled_tokens) + len(skipped_tokens)) / terminal_count) * 100.0, 1)
        if terminal_count > 0
        else 0.0
    )

    hour_buckets: dict[int, int] = defaultdict(int)
    for tok in tokens:
        hour_buckets[_as_utc(tok.joined_at).hour] += 1

    peak_hours = [
        HourlyVolumePoint(hour=h, label=f"{h:02d}:00", count=hour_buckets[h])
        for h in range(24)
        if hour_buckets[h] > 0
    ]
    peak_hour_point = max(peak_hours, key=lambda p: p.count, default=None)

    daily_map: dict[str, list[QueueToken]] = defaultdict(list)
    for tok in tokens:
        daily_map[_as_utc(tok.joined_at).date().isoformat()].append(tok)

    daily_trends: list[DailyTrendPoint] = []
    for offset in range(days - 1, -1, -1):
        day_str = (now.date() - timedelta(days=offset)).isoformat()
        day_tokens = daily_map.get(day_str, [])
        day_waits = [w for t in day_tokens if (w := _wait_minutes(t)) is not None]
        daily_trends.append(
            DailyTrendPoint(
                date=day_str,
                issued=len(day_tokens),
                served=sum(1 for t in day_tokens if t.status == TokenStatus.COMPLETED),
                cancelled=sum(1 for t in day_tokens if t.status == TokenStatus.CANCELLED),
                skipped=sum(1 for t in day_tokens if t.status == TokenStatus.SKIPPED),
                avg_wait_minutes=round(sum(day_waits) / len(day_waits), 1) if day_waits else 0.0,
            )
        )

    counters = list(db.scalars(select(Counter).where(Counter.business_id == business_id)))
    counter_perf: list[CounterPerformancePoint] = []
    for ctr in counters:
        ctr_served = [t for t in served_tokens if t.counter_id == ctr.id]
        ctr_svc_times = [s for t in ctr_served if (s := _service_minutes(t)) is not None]
        counter_perf.append(
            CounterPerformancePoint(
                counter_id=ctr.id,
                counter_name=ctr.name,
                served_count=len(ctr_served),
                avg_service_minutes=round(sum(ctr_svc_times) / len(ctr_svc_times), 1)
                if ctr_svc_times
                else 0.0,
            )
        )

    return AnalyticsSummaryResponse(
        business_id=business_id,
        period_days=days,
        total_tokens_issued=total_issued,
        total_customers_served=len(served_tokens),
        average_wait_minutes=avg_wait,
        average_service_minutes=avg_service,
        abandonment_rate_percent=abandonment_rate,
        peak_hour_label=peak_hour_point.label if peak_hour_point else None,
        peak_hours=peak_hours,
        daily_trends=daily_trends,
        counter_performance=counter_perf,
    )


def compute_queue_intelligence(db: Session, business_id: int) -> IntelligenceReportResponse:
    now = datetime.now(timezone.utc)
    analytics = compute_analytics_summary(db, business_id, days=14)
    settings_row = db.scalar(
        select(BusinessSettings).where(BusinessSettings.business_id == business_id)
    )
    default_svc = float(settings_row.default_service_minutes if settings_row else 8)
    multiplier = (settings_row.long_wait_threshold_multiplier if settings_row else 150) / 100.0

    est_svc = analytics.average_service_minutes if analytics.average_service_minutes > 0 else default_svc
    est_wait = analytics.average_wait_minutes

    # Efficiency = served / total terminal outcomes
    all_recent = list(
        db.scalars(
            select(QueueToken).where(
                QueueToken.business_id == business_id,
                QueueToken.joined_at >= now - timedelta(days=14),
            )
        )
    )
    served_cnt = sum(1 for t in all_recent if t.status == TokenStatus.COMPLETED)
    terminal_cnt = sum(
        1
        for t in all_recent
        if t.status in (TokenStatus.COMPLETED, TokenStatus.CANCELLED, TokenStatus.SKIPPED)
    )
    efficiency = round((served_cnt / terminal_cnt) * 100.0, 1) if terminal_cnt > 0 else 100.0

    waiting_tokens = list(
        db.scalars(
            select(QueueToken).where(
                QueueToken.business_id == business_id,
                QueueToken.status == TokenStatus.WAITING,
            )
        )
    )
    open_counters = sum(
        1 for c in db.scalars(select(Counter).where(Counter.business_id == business_id)) if c.is_open
    )

    threshold_minutes = round(max(est_wait * multiplier if est_wait > 0 else est_svc * multiplier, 12.0), 1)
    queue_names = {q.id: q.name for q in db.scalars(select(Queue).where(Queue.business_id == business_id))}
    alerts: list[LongWaitAlert] = []
    for tok in waiting_tokens:
        waited = (_as_utc(now) - _as_utc(tok.joined_at)).total_seconds() / 60.0
        if waited >= threshold_minutes:
            alerts.append(
                LongWaitAlert(
                    token_id=tok.id,
                    token_number=tok.token_number,
                    queue_name=queue_names.get(tok.queue_id, "Queue"),
                    customer_name=tok.customer_name,
                    waiting_minutes=round(waited, 1),
                    threshold_minutes=threshold_minutes,
                )
            )

    today_str = now.date().isoformat()
    yesterday_str = (now.date() - timedelta(days=1)).isoformat()
    today_pt = next((d for d in analytics.daily_trends if d.date == today_str), None)
    yest_pt = next((d for d in analytics.daily_trends if d.date == yesterday_str), None)
    today_served = today_pt.served if today_pt else 0
    yest_served = yest_pt.served if yest_pt else 0
    delta_pct = (
        round(((today_served - yest_served) / yest_served) * 100.0, 1)
        if yest_served > 0
        else (100.0 if today_served > 0 else 0.0)
    )

    recommendations: list[str] = []
    if alerts:
        recommendations.append(
            f"{len(alerts)} waiting token(s) exceeded the {threshold_minutes} min threshold; consider opening an additional counter or recalling skipped slots."
        )
    if analytics.abandonment_rate_percent > 15.0:
        recommendations.append(
            f"Queue abandonment rate is {analytics.abandonment_rate_percent}%. Reducing initial wait time or adding a fast-track service can improve retention."
        )
    if analytics.peak_hour_label:
        recommendations.append(
            f"Peak arrival hour is {analytics.peak_hour_label}. Schedule full staff coverage 15 minutes prior to this window."
        )
    if open_counters == 0:
        recommendations.append("No counters are currently marked open. Open at least one counter to improve throughput.")
    if not recommendations:
        recommendations.append(
            "Queue operations are running smoothly within target service thresholds based on collected data."
        )

    return IntelligenceReportResponse(
        business_id=business_id,
        estimated_avg_service_minutes=est_svc,
        estimated_avg_wait_minutes=est_wait,
        service_efficiency_percent=efficiency,
        active_waiting_count=len(waiting_tokens),
        open_counters_count=open_counters,
        peak_hour_label=analytics.peak_hour_label,
        long_wait_alerts=alerts,
        daily_comparison=DailyComparison(
            today_served=today_served,
            yesterday_served=yest_served,
            served_delta_percent=delta_pct,
            today_avg_wait_minutes=today_pt.avg_wait_minutes if today_pt else 0.0,
            yesterday_avg_wait_minutes=yest_pt.avg_wait_minutes if yest_pt else 0.0,
        ),
        recommendations=recommendations,
    )
