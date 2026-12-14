from datetime import datetime, timezone
import secrets
from threading import Lock
from typing import Optional

from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.business import Business, BusinessSettings, Counter, Service, Staff
from app.models.enums import NotificationType, QueueEventType, QueueStatus, TokenStatus
from app.models.queue import Notification, Queue, QueueEvent, QueueToken
from app.schemas.queue import (
    PublicQueueInfoResponse,
    PublicTokenTrackingResponse,
    QueueResponse,
    QueueTokenResponse,
)

# Serializes sequence generation per queue_id in single-process SQLite mode while
# PostgreSQL also enforces row-level locking via SELECT ... FOR UPDATE.
_queue_locks: dict[int, Lock] = {}
_queue_locks_guard = Lock()

ACTIVE_TOKEN_STATUSES = (TokenStatus.WAITING, TokenStatus.CALLED, TokenStatus.SERVING)

ALLOWED_TOKEN_TRANSITIONS: dict[TokenStatus, set[TokenStatus]] = {
    TokenStatus.WAITING: {TokenStatus.CALLED, TokenStatus.SKIPPED, TokenStatus.CANCELLED},
    TokenStatus.CALLED: {TokenStatus.SERVING, TokenStatus.SKIPPED, TokenStatus.CANCELLED, TokenStatus.CALLED},
    TokenStatus.SERVING: {TokenStatus.COMPLETED, TokenStatus.SKIPPED, TokenStatus.CANCELLED},
    TokenStatus.SKIPPED: {TokenStatus.CALLED, TokenStatus.CANCELLED},
    TokenStatus.COMPLETED: set(),
    TokenStatus.CANCELLED: set(),
}


def _get_queue_lock(queue_id: int) -> Lock:
    with _queue_locks_guard:
        if queue_id not in _queue_locks:
            _queue_locks[queue_id] = Lock()
        return _queue_locks[queue_id]


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


def _as_utc(dt: datetime) -> datetime:
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt


def record_event(
    db: Session,
    *,
    business_id: int,
    queue_id: int,
    event_type: QueueEventType,
    token_id: Optional[int] = None,
    actor_user_id: Optional[int] = None,
    from_status: Optional[str] = None,
    to_status: Optional[str] = None,
    details: Optional[str] = None,
) -> QueueEvent:
    event = QueueEvent(
        business_id=business_id,
        queue_id=queue_id,
        token_id=token_id,
        actor_user_id=actor_user_id,
        event_type=event_type,
        from_status=from_status,
        to_status=to_status,
        details=details,
    )
    db.add(event)
    return event


def estimate_service_duration_minutes(db: Session, queue: Queue, service: Optional[Service]) -> float:
    completed_tokens = list(
        db.scalars(
            select(QueueToken)
            .where(
                QueueToken.queue_id == queue.id,
                QueueToken.status == TokenStatus.COMPLETED,
                QueueToken.served_at.is_not(None),
                QueueToken.completed_at.is_not(None),
            )
            .order_by(QueueToken.completed_at.desc())
            .limit(30)
        )
    )
    durations: list[float] = []
    for tok in completed_tokens:
        if tok.served_at and tok.completed_at:
            diff_min = (_as_utc(tok.completed_at) - _as_utc(tok.served_at)).total_seconds() / 60.0
            if 0.25 <= diff_min <= 240.0:
                durations.append(diff_min)

    if durations:
        return sum(durations) / len(durations)
    if service:
        return float(service.estimated_minutes)
    settings_row = db.scalar(
        select(BusinessSettings).where(BusinessSettings.business_id == queue.business_id)
    )
    return float(settings_row.default_service_minutes if settings_row else 8)


def active_counter_count(db: Session, business_id: int) -> int:
    count = db.scalar(
        select(func.count(Counter.id)).where(Counter.business_id == business_id, Counter.is_open.is_(True))
    )
    return max(int(count or 0), 1)


def get_currently_serving_token_number(db: Session, queue_id: int) -> Optional[str]:
    serving = db.scalar(
        select(QueueToken)
        .where(QueueToken.queue_id == queue_id, QueueToken.status == TokenStatus.SERVING)
        .order_by(QueueToken.served_at.desc())
    )
    if serving:
        return serving.token_number
    called = db.scalar(
        select(QueueToken)
        .where(QueueToken.queue_id == queue_id, QueueToken.status == TokenStatus.CALLED)
        .order_by(QueueToken.called_at.desc())
    )
    return called.token_number if called else None


def compute_token_position_and_eta(
    db: Session, queue: Queue, token: QueueToken, service: Optional[Service] = None
) -> tuple[int, int, int]:
    if token.status == TokenStatus.SERVING:
        return 0, 0, 0
    if token.status == TokenStatus.CALLED:
        return 1, 0, 1
    if token.status in (TokenStatus.COMPLETED, TokenStatus.CANCELLED, TokenStatus.SKIPPED):
        return 0, 0, 0

    ahead = int(
        db.scalar(
            select(func.count(QueueToken.id)).where(
                QueueToken.queue_id == queue.id,
                QueueToken.status == TokenStatus.WAITING,
                QueueToken.id < token.id,
            )
        )
        or 0
    )
    called_ahead = int(
        db.scalar(
            select(func.count(QueueToken.id)).where(
                QueueToken.queue_id == queue.id,
                QueueToken.status == TokenStatus.CALLED,
            )
        )
        or 0
    )
    people_ahead = ahead + called_ahead
    position = people_ahead + 1
    svc = service or db.get(Service, queue.service_id)
    avg_minutes = estimate_service_duration_minutes(db, queue, svc)
    counters = active_counter_count(db, queue.business_id)
    eta = max(1, round((people_ahead * avg_minutes) / counters)) if people_ahead > 0 else max(1, round(avg_minutes / counters))
    return position, people_ahead, eta


def build_queue_response(db: Session, queue: Queue) -> QueueResponse:
    service = db.get(Service, queue.service_id)
    waiting_count = int(
        db.scalar(
            select(func.count(QueueToken.id)).where(
                QueueToken.queue_id == queue.id,
                QueueToken.status == TokenStatus.WAITING,
            )
        )
        or 0
    )
    avg_min = estimate_service_duration_minutes(db, queue, service)
    counters = active_counter_count(db, queue.business_id)
    eta = round((waiting_count * avg_min) / counters) if waiting_count > 0 else 0
    return QueueResponse(
        id=queue.id,
        business_id=queue.business_id,
        service_id=queue.service_id,
        service_name=service.name if service else None,
        service_prefix=service.code_prefix if service else None,
        default_counter_id=queue.default_counter_id,
        name=queue.name,
        public_code=queue.public_code,
        status=queue.status,
        max_capacity=queue.max_capacity,
        current_sequence=queue.current_sequence,
        waiting_count=waiting_count,
        serving_token=get_currently_serving_token_number(db, queue.id),
        estimated_wait_minutes=eta,
        created_at=queue.created_at,
    )


def build_token_response(db: Session, queue: Queue, token: QueueToken) -> QueueTokenResponse:
    position, ahead, eta = compute_token_position_and_eta(db, queue, token)
    counter = db.get(Counter, token.counter_id) if token.counter_id else None
    return QueueTokenResponse(
        id=token.id,
        queue_id=token.queue_id,
        business_id=token.business_id,
        counter_id=token.counter_id,
        counter_name=counter.name if counter else None,
        token_number=token.token_number,
        tracking_token=token.tracking_token,
        customer_name=token.customer_name,
        customer_phone=token.customer_phone,
        notes=token.notes,
        status=token.status,
        position=position,
        people_ahead=ahead,
        estimated_wait_minutes=eta,
        joined_at=token.joined_at,
        called_at=token.called_at,
        served_at=token.served_at,
        completed_at=token.completed_at,
        cancelled_at=token.cancelled_at,
    )


def build_public_queue_info(db: Session, queue: Queue) -> PublicQueueInfoResponse:
    business = db.get(Business, queue.business_id)
    service = db.get(Service, queue.service_id)
    settings_row = db.scalar(
        select(BusinessSettings).where(BusinessSettings.business_id == queue.business_id)
    )
    waiting_count = int(
        db.scalar(
            select(func.count(QueueToken.id)).where(
                QueueToken.queue_id == queue.id,
                QueueToken.status == TokenStatus.WAITING,
            )
        )
        or 0
    )
    avg_min = estimate_service_duration_minutes(db, queue, service)
    counters = active_counter_count(db, queue.business_id)
    eta = round((waiting_count * avg_min) / counters) if waiting_count > 0 else 0
    return PublicQueueInfoResponse(
        queue_id=queue.id,
        public_code=queue.public_code,
        queue_name=queue.name,
        status=queue.status,
        business_id=queue.business_id,
        business_name=business.name if business else "Business",
        business_category=business.category if business else "Service",
        business_address=business.address if business else None,
        service_name=service.name if service else "Service",
        service_estimated_minutes=service.estimated_minutes if service else 10,
        waiting_count=waiting_count,
        currently_serving_token=get_currently_serving_token_number(db, queue.id),
        estimated_wait_minutes=eta,
        allow_guest_join=settings_row.allow_guest_join if settings_row else True,
    )


def build_public_tracking(db: Session, token: QueueToken) -> PublicTokenTrackingResponse:
    queue = db.get(Queue, token.queue_id)
    assert queue is not None
    business = db.get(Business, queue.business_id)
    service = db.get(Service, queue.service_id)
    counter = db.get(Counter, token.counter_id) if token.counter_id else None
    position, ahead, eta = compute_token_position_and_eta(db, queue, token, service)

    if token.status == TokenStatus.COMPLETED:
        progress = 100
    elif token.status == TokenStatus.SERVING:
        progress = 92
    elif token.status == TokenStatus.CALLED:
        progress = 80
    elif token.status in (TokenStatus.CANCELLED, TokenStatus.SKIPPED):
        progress = 0
    else:
        total_waiting = int(
            db.scalar(
                select(func.count(QueueToken.id)).where(
                    QueueToken.queue_id == queue.id,
                    QueueToken.status.in_(ACTIVE_TOKEN_STATUSES),
                )
            )
            or 1
        )
        progress = max(12, min(75, round(((total_waiting - ahead) / max(total_waiting, 1)) * 75)))

    avg_min = estimate_service_duration_minutes(db, queue, service)
    settings_row = db.scalar(
        select(BusinessSettings).where(BusinessSettings.business_id == queue.business_id)
    )
    multiplier = (settings_row.long_wait_threshold_multiplier if settings_row else 150) / 100.0
    waited_minutes = (_utcnow() - _as_utc(token.joined_at)).total_seconds() / 60.0
    is_long_wait = token.status == TokenStatus.WAITING and waited_minutes > max(avg_min * multiplier * 1.5, 15.0)

    return PublicTokenTrackingResponse(
        tracking_token=token.tracking_token,
        token_number=token.token_number,
        status=token.status,
        customer_name=token.customer_name,
        position=position,
        people_ahead=ahead,
        currently_serving_token=get_currently_serving_token_number(db, queue.id),
        estimated_wait_minutes=eta,
        progress_percent=progress,
        counter_name=counter.name if counter else None,
        queue_id=queue.id,
        queue_name=queue.name,
        queue_status=queue.status,
        public_code=queue.public_code,
        business_name=business.name if business else "Business",
        business_category=business.category if business else "Service",
        business_address=business.address if business else None,
        joined_at=token.joined_at,
        called_at=token.called_at,
        served_at=token.served_at,
        completed_at=token.completed_at,
        is_long_wait=is_long_wait,
    )


def issue_token(
    db: Session,
    *,
    queue: Queue,
    customer_name: str,
    customer_phone: Optional[str] = None,
    notes: Optional[str] = None,
    guest_session_key: Optional[str] = None,
    customer_user_id: Optional[int] = None,
) -> QueueToken:
    lock = _get_queue_lock(queue.id)
    with lock:
        dialect_name = db.bind.dialect.name if db.bind is not None else "sqlite"
        stmt = select(Queue).where(Queue.id == queue.id).execution_options(populate_existing=True)
        if dialect_name == "postgresql":
            stmt = stmt.with_for_update()
        locked_queue = db.scalar(stmt)
        if not locked_queue:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Queue not found")

        if locked_queue.status != QueueStatus.ACTIVE:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Queue is currently {locked_queue.status.value} and not accepting new tokens",
            )

        # Prevent duplicate active tokens for same guest_session_key or authenticated customer
        if guest_session_key:
            dup_guest = db.scalar(
                select(QueueToken).where(
                    QueueToken.queue_id == locked_queue.id,
                    QueueToken.guest_session_key == guest_session_key,
                    QueueToken.status.in_(ACTIVE_TOKEN_STATUSES),
                )
            )
            if dup_guest:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail=f"You already have an active token ({dup_guest.token_number}) in this queue",
                )

        if customer_user_id:
            dup_user = db.scalar(
                select(QueueToken).where(
                    QueueToken.queue_id == locked_queue.id,
                    QueueToken.customer_user_id == customer_user_id,
                    QueueToken.status.in_(ACTIVE_TOKEN_STATUSES),
                )
            )
            if dup_user:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail=f"You already have an active token ({dup_user.token_number}) in this queue",
                )

        active_count = int(
            db.scalar(
                select(func.count(QueueToken.id)).where(
                    QueueToken.queue_id == locked_queue.id,
                    QueueToken.status.in_(ACTIVE_TOKEN_STATUSES),
                )
            )
            or 0
        )
        if active_count >= locked_queue.max_capacity:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Queue has reached maximum capacity",
            )

        today = _utcnow().date()
        if locked_queue.sequence_date != today:
            locked_queue.sequence_date = today
            locked_queue.current_sequence = 0

        locked_queue.current_sequence += 1
        seq_num = locked_queue.current_sequence

        service = db.get(Service, locked_queue.service_id)
        prefix = (service.code_prefix if service else "A").upper()
        token_number = f"{prefix}-{seq_num:03d}"
        tracking_token = secrets.token_urlsafe(18)

        token = QueueToken(
            queue_id=locked_queue.id,
            business_id=locked_queue.business_id,
            counter_id=locked_queue.default_counter_id,
            customer_user_id=customer_user_id,
            sequence_date=today,
            sequence_number=seq_num,
            token_number=token_number,
            tracking_token=tracking_token,
            guest_session_key=guest_session_key,
            customer_name=customer_name.strip() or "Guest",
            customer_phone=customer_phone,
            notes=notes,
            status=TokenStatus.WAITING,
        )
        db.add(token)
        db.flush()

        record_event(
            db,
            business_id=locked_queue.business_id,
            queue_id=locked_queue.id,
            token_id=token.id,
            actor_user_id=customer_user_id,
            event_type=QueueEventType.TOKEN_ISSUED,
            from_status=None,
            to_status=TokenStatus.WAITING.value,
            details=f"Issued token {token_number} to {token.customer_name}",
        )

        if customer_user_id:
            db.add(
                Notification(
                    business_id=locked_queue.business_id,
                    user_id=customer_user_id,
                    token_id=token.id,
                    type=NotificationType.TOKEN_ISSUED,
                    title=f"Token {token_number} confirmed",
                    message=f"You joined {locked_queue.name}.",
                )
            )

        db.commit()
        db.refresh(token)
        return token


def transition_token(
    db: Session,
    *,
    token: QueueToken,
    target_status: TokenStatus,
    actor_user_id: Optional[int] = None,
    counter_id: Optional[int] = None,
    is_recall: bool = False,
) -> QueueToken:
    allowed = ALLOWED_TOKEN_TRANSITIONS.get(token.status, set())
    if target_status not in allowed:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Invalid state transition from '{token.status.value}' to '{target_status.value}'",
        )

    previous_status = token.status
    now = _utcnow()
    token.status = target_status

    if counter_id is not None:
        token.counter_id = counter_id

    if actor_user_id is not None:
        staff_row = db.scalar(
            select(Staff).where(Staff.business_id == token.business_id, Staff.user_id == actor_user_id)
        )
        if staff_row:
            token.served_by_staff_id = staff_row.id

    event_map = {
        TokenStatus.CALLED: QueueEventType.TOKEN_RECALLED if is_recall else QueueEventType.TOKEN_CALLED,
        TokenStatus.SERVING: QueueEventType.TOKEN_SERVING,
        TokenStatus.COMPLETED: QueueEventType.TOKEN_COMPLETED,
        TokenStatus.SKIPPED: QueueEventType.TOKEN_SKIPPED,
        TokenStatus.CANCELLED: QueueEventType.TOKEN_CANCELLED,
    }

    if target_status == TokenStatus.CALLED:
        token.called_at = now
        if token.customer_user_id:
            db.add(
                Notification(
                    business_id=token.business_id,
                    user_id=token.customer_user_id,
                    token_id=token.id,
                    type=NotificationType.TOKEN_CALLED,
                    title=f"Token {token.token_number} is called",
                    message="Please proceed to your assigned counter.",
                )
            )
    elif target_status == TokenStatus.SERVING:
        token.served_at = token.served_at or now
    elif target_status == TokenStatus.COMPLETED:
        token.served_at = token.served_at or now
        token.completed_at = now
    elif target_status == TokenStatus.CANCELLED:
        token.cancelled_at = now

    record_event(
        db,
        business_id=token.business_id,
        queue_id=token.queue_id,
        token_id=token.id,
        actor_user_id=actor_user_id,
        event_type=event_map[target_status],
        from_status=previous_status.value,
        to_status=target_status.value,
        details=f"Token {token.token_number} moved from {previous_status.value} to {target_status.value}",
    )
    db.commit()
    db.refresh(token)
    return token


def call_next_token(
    db: Session,
    *,
    queue: Queue,
    actor_user_id: int,
    counter_id: Optional[int] = None,
) -> QueueToken:
    next_token = db.scalar(
        select(QueueToken)
        .where(QueueToken.queue_id == queue.id, QueueToken.status == TokenStatus.WAITING)
        .order_by(QueueToken.sequence_number.asc(), QueueToken.id.asc())
    )
    if not next_token:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No waiting tokens in this queue",
        )
    resolved_counter_id = counter_id if counter_id is not None else queue.default_counter_id
    return transition_token(
        db,
        token=next_token,
        target_status=TokenStatus.CALLED,
        actor_user_id=actor_user_id,
        counter_id=resolved_counter_id,
    )
