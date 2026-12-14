from io import BytesIO
import secrets
from typing import Optional

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query, Response, status
import qrcode
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.permissions import get_authorized_business
from app.core.security import get_current_user
from app.db.session import get_db
from app.models.business import Counter, Service
from app.models.enums import QueueEventType, QueueStatus, TokenStatus
from app.models.queue import Queue, QueueEvent, QueueToken
from app.models.user import User
from app.schemas.queue import (
    CallNextRequest,
    QueueCreateRequest,
    QueueEventResponse,
    QueueResponse,
    QueueTokenResponse,
    QueueUpdateRequest,
)
from app.services.queue_service import (
    build_public_queue_info,
    build_public_tracking,
    build_queue_response,
    build_token_response,
    call_next_token,
    record_event,
    transition_token,
)
from app.websocket.manager import ws_manager

router = APIRouter(prefix="/businesses/{business_id}/queues", tags=["Queue Operations"])
settings = get_settings()


async def _broadcast_queue_and_tokens(db: Session, queue: Queue, token: Optional[QueueToken] = None) -> None:
    queue_payload = {
        "type": "queue_updated",
        "queue": build_public_queue_info(db, queue).model_dump(mode="json"),
    }
    await ws_manager.broadcast(f"queue:{queue.public_code}", queue_payload)
    await ws_manager.broadcast(f"business:{queue.business_id}", {"type": "business_queue_updated", "queue_id": queue.id})

    # Notify active waiting/called/serving tokens in this queue so their position/ETA updates live
    active_tokens = list(
        db.scalars(
            select(QueueToken).where(
                QueueToken.queue_id == queue.id,
                QueueToken.status.in_((TokenStatus.WAITING, TokenStatus.CALLED, TokenStatus.SERVING)),
            )
        )
    )
    for active_tok in active_tokens:
        await ws_manager.broadcast(
            f"token:{active_tok.tracking_token}",
            {
                "type": "token_updated",
                "token": build_public_tracking(db, active_tok).model_dump(mode="json"),
            },
        )
    if token and token.status in (TokenStatus.COMPLETED, TokenStatus.CANCELLED, TokenStatus.SKIPPED):
        await ws_manager.broadcast(
            f"token:{token.tracking_token}",
            {
                "type": "token_updated",
                "token": build_public_tracking(db, token).model_dump(mode="json"),
            },
        )


def _get_queue_for_business(db: Session, business_id: int, queue_id: int) -> Queue:
    queue = db.scalar(select(Queue).where(Queue.id == queue_id, Queue.business_id == business_id))
    if not queue:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Queue not found")
    return queue


@router.get("", response_model=list[QueueResponse])
def list_queues(
    business_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[QueueResponse]:
    get_authorized_business(db, current_user, business_id)
    rows = list(
        db.scalars(
            select(Queue).where(Queue.business_id == business_id).order_by(Queue.id.asc())
        )
    )
    return [build_queue_response(db, q) for q in rows]


@router.post("", response_model=QueueResponse, status_code=status.HTTP_201_CREATED)
def create_queue(
    business_id: int,
    payload: QueueCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> QueueResponse:
    get_authorized_business(db, current_user, business_id, require_owner=True)

    service = db.scalar(
        select(Service).where(Service.id == payload.service_id, Service.business_id == business_id)
    )
    if not service:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Service not found")

    if payload.default_counter_id is not None:
        counter = db.scalar(
            select(Counter).where(
                Counter.id == payload.default_counter_id, Counter.business_id == business_id
            )
        )
        if not counter:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Counter not found")

    public_code = f"{service.code_prefix.lower()}-{secrets.token_hex(3)}"
    queue = Queue(
        business_id=business_id,
        service_id=service.id,
        default_counter_id=payload.default_counter_id,
        name=payload.name.strip(),
        public_code=public_code,
        max_capacity=payload.max_capacity,
    )
    db.add(queue)
    db.flush()
    record_event(
        db,
        business_id=business_id,
        queue_id=queue.id,
        actor_user_id=current_user.id,
        event_type=QueueEventType.QUEUE_CREATED,
        to_status=QueueStatus.ACTIVE.value,
        details=f"Created queue '{queue.name}'",
    )
    db.commit()
    db.refresh(queue)
    return build_queue_response(db, queue)


@router.patch("/{queue_id}", response_model=QueueResponse)
def update_queue(
    business_id: int,
    queue_id: int,
    payload: QueueUpdateRequest,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> QueueResponse:
    get_authorized_business(db, current_user, business_id)
    queue = _get_queue_for_business(db, business_id, queue_id)
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(queue, field, value)
    db.commit()
    db.refresh(queue)
    background_tasks.add_task(_broadcast_queue_and_tokens, db, queue)
    return build_queue_response(db, queue)


@router.post("/{queue_id}/pause", response_model=QueueResponse)
def pause_queue(
    business_id: int,
    queue_id: int,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> QueueResponse:
    get_authorized_business(db, current_user, business_id)
    queue = _get_queue_for_business(db, business_id, queue_id)
    prev = queue.status.value
    queue.status = QueueStatus.PAUSED
    record_event(
        db,
        business_id=business_id,
        queue_id=queue.id,
        actor_user_id=current_user.id,
        event_type=QueueEventType.QUEUE_PAUSED,
        from_status=prev,
        to_status=QueueStatus.PAUSED.value,
        details="Queue paused by staff/owner",
    )
    db.commit()
    db.refresh(queue)
    background_tasks.add_task(_broadcast_queue_and_tokens, db, queue)
    return build_queue_response(db, queue)


@router.post("/{queue_id}/resume", response_model=QueueResponse)
def resume_queue(
    business_id: int,
    queue_id: int,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> QueueResponse:
    get_authorized_business(db, current_user, business_id)
    queue = _get_queue_for_business(db, business_id, queue_id)
    prev = queue.status.value
    queue.status = QueueStatus.ACTIVE
    record_event(
        db,
        business_id=business_id,
        queue_id=queue.id,
        actor_user_id=current_user.id,
        event_type=QueueEventType.QUEUE_RESUMED,
        from_status=prev,
        to_status=QueueStatus.ACTIVE.value,
        details="Queue resumed by staff/owner",
    )
    db.commit()
    db.refresh(queue)
    background_tasks.add_task(_broadcast_queue_and_tokens, db, queue)
    return build_queue_response(db, queue)


@router.get("/{queue_id}/tokens", response_model=list[QueueTokenResponse])
def list_queue_tokens(
    business_id: int,
    queue_id: int,
    status_filter: Optional[TokenStatus] = Query(default=None, alias="status"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[QueueTokenResponse]:
    get_authorized_business(db, current_user, business_id)
    queue = _get_queue_for_business(db, business_id, queue_id)
    stmt = select(QueueToken).where(QueueToken.queue_id == queue.id)
    if status_filter:
        stmt = stmt.where(QueueToken.status == status_filter)
    stmt = stmt.order_by(QueueToken.sequence_number.asc(), QueueToken.id.asc())
    tokens = list(db.scalars(stmt))
    return [build_token_response(db, queue, t) for t in tokens]


@router.post("/{queue_id}/call-next", response_model=QueueTokenResponse)
def staff_call_next(
    business_id: int,
    queue_id: int,
    background_tasks: BackgroundTasks,
    payload: Optional[CallNextRequest] = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> QueueTokenResponse:
    get_authorized_business(db, current_user, business_id)
    queue = _get_queue_for_business(db, business_id, queue_id)
    token = call_next_token(
        db,
        queue=queue,
        actor_user_id=current_user.id,
        counter_id=payload.counter_id if payload else None,
    )
    background_tasks.add_task(_broadcast_queue_and_tokens, db, queue, token)
    return build_token_response(db, queue, token)


def _get_token_in_queue(db: Session, queue_id: int, token_id: int) -> QueueToken:
    token = db.scalar(
        select(QueueToken).where(QueueToken.id == token_id, QueueToken.queue_id == queue_id)
    )
    if not token:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Token not found")
    return token


@router.post("/{queue_id}/tokens/{token_id}/serve", response_model=QueueTokenResponse)
def staff_start_serving(
    business_id: int,
    queue_id: int,
    token_id: int,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> QueueTokenResponse:
    get_authorized_business(db, current_user, business_id)
    queue = _get_queue_for_business(db, business_id, queue_id)
    token = _get_token_in_queue(db, queue.id, token_id)
    updated = transition_token(
        db, token=token, target_status=TokenStatus.SERVING, actor_user_id=current_user.id
    )
    background_tasks.add_task(_broadcast_queue_and_tokens, db, queue, updated)
    return build_token_response(db, queue, updated)


@router.post("/{queue_id}/tokens/{token_id}/complete", response_model=QueueTokenResponse)
def staff_complete_token(
    business_id: int,
    queue_id: int,
    token_id: int,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> QueueTokenResponse:
    get_authorized_business(db, current_user, business_id)
    queue = _get_queue_for_business(db, business_id, queue_id)
    token = _get_token_in_queue(db, queue.id, token_id)
    updated = transition_token(
        db, token=token, target_status=TokenStatus.COMPLETED, actor_user_id=current_user.id
    )
    background_tasks.add_task(_broadcast_queue_and_tokens, db, queue, updated)
    return build_token_response(db, queue, updated)


@router.post("/{queue_id}/tokens/{token_id}/skip", response_model=QueueTokenResponse)
def staff_skip_token(
    business_id: int,
    queue_id: int,
    token_id: int,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> QueueTokenResponse:
    get_authorized_business(db, current_user, business_id)
    queue = _get_queue_for_business(db, business_id, queue_id)
    token = _get_token_in_queue(db, queue.id, token_id)
    updated = transition_token(
        db, token=token, target_status=TokenStatus.SKIPPED, actor_user_id=current_user.id
    )
    background_tasks.add_task(_broadcast_queue_and_tokens, db, queue, updated)
    return build_token_response(db, queue, updated)


@router.post("/{queue_id}/tokens/{token_id}/recall", response_model=QueueTokenResponse)
def staff_recall_token(
    business_id: int,
    queue_id: int,
    token_id: int,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> QueueTokenResponse:
    get_authorized_business(db, current_user, business_id)
    queue = _get_queue_for_business(db, business_id, queue_id)
    token = _get_token_in_queue(db, queue.id, token_id)
    updated = transition_token(
        db,
        token=token,
        target_status=TokenStatus.CALLED,
        actor_user_id=current_user.id,
        is_recall=True,
    )
    background_tasks.add_task(_broadcast_queue_and_tokens, db, queue, updated)
    return build_token_response(db, queue, updated)


@router.post("/{queue_id}/tokens/{token_id}/cancel", response_model=QueueTokenResponse)
def staff_cancel_token(
    business_id: int,
    queue_id: int,
    token_id: int,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> QueueTokenResponse:
    get_authorized_business(db, current_user, business_id)
    queue = _get_queue_for_business(db, business_id, queue_id)
    token = _get_token_in_queue(db, queue.id, token_id)
    updated = transition_token(
        db, token=token, target_status=TokenStatus.CANCELLED, actor_user_id=current_user.id
    )
    background_tasks.add_task(_broadcast_queue_and_tokens, db, queue, updated)
    return build_token_response(db, queue, updated)


@router.get("/{queue_id}/events", response_model=list[QueueEventResponse])
def list_queue_events(
    business_id: int,
    queue_id: int,
    limit: int = Query(default=50, ge=1, le=200),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[QueueEvent]:
    get_authorized_business(db, current_user, business_id)
    queue = _get_queue_for_business(db, business_id, queue_id)
    return list(
        db.scalars(
            select(QueueEvent)
            .where(QueueEvent.queue_id == queue.id)
            .order_by(QueueEvent.created_at.desc())
            .limit(limit)
        )
    )


@router.get("/{queue_id}/qr")
def get_queue_qr_png(
    business_id: int,
    queue_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Response:
    get_authorized_business(db, current_user, business_id)
    queue = _get_queue_for_business(db, business_id, queue_id)
    target_url = f"{settings.PUBLIC_APP_URL.rstrip('/')}/q/{queue.public_code}"

    qr = qrcode.QRCode(version=1, box_size=10, border=3)
    qr.add_data(target_url)
    qr.make(fit=True)
    img = qr.make_image(fill_color="#163B2B", back_color="#FDFBF7")
    buffer = BytesIO()
    img.save(buffer, format="PNG")
    return Response(
        content=buffer.getvalue(),
        media_type="image/png",
        headers={"Content-Disposition": f'inline; filename="queueless-{queue.public_code}.png"'},
    )
