from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.v1.queues import _broadcast_queue_and_tokens
from app.core.config import get_settings
from app.core.rate_limit import limit_requests
from app.db.session import get_db
from app.models.enums import TokenStatus
from app.models.queue import Queue, QueueToken
from app.schemas.queue import (
    JoinQueueRequest,
    PublicQueueInfoResponse,
    PublicTokenTrackingResponse,
)
from app.services.queue_service import (
    build_public_queue_info,
    build_public_tracking,
    issue_token,
    transition_token,
)

router = APIRouter(prefix="/public", tags=["Public Queue & Tracking"])
settings = get_settings()


@router.get("/queues/{public_code}", response_model=PublicQueueInfoResponse)
def get_public_queue(public_code: str, db: Session = Depends(get_db)) -> PublicQueueInfoResponse:
    queue = db.scalar(select(Queue).where(Queue.public_code == public_code))
    if not queue:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Queue not found")
    return build_public_queue_info(db, queue)


@router.post(
    "/queues/{public_code}/join",
    response_model=PublicTokenTrackingResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(limit_requests("public_join", settings.RATE_LIMIT_PUBLIC_JOIN_PER_MINUTE))],
)
def join_public_queue(
    public_code: str,
    payload: JoinQueueRequest,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
) -> PublicTokenTrackingResponse:
    queue = db.scalar(select(Queue).where(Queue.public_code == public_code))
    if not queue:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Queue not found")

    token = issue_token(
        db,
        queue=queue,
        customer_name=payload.customer_name,
        customer_phone=payload.customer_phone,
        notes=payload.notes,
        guest_session_key=payload.guest_session_key,
    )
    background_tasks.add_task(_broadcast_queue_and_tokens, db, queue, token)
    return build_public_tracking(db, token)


@router.get("/tokens/{tracking_token}", response_model=PublicTokenTrackingResponse)
def get_token_tracking(
    tracking_token: str,
    db: Session = Depends(get_db),
) -> PublicTokenTrackingResponse:
    token = db.scalar(select(QueueToken).where(QueueToken.tracking_token == tracking_token))
    if not token:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Tracking token not found")
    return build_public_tracking(db, token)


@router.post("/tokens/{tracking_token}/cancel", response_model=PublicTokenTrackingResponse)
def leave_queue(
    tracking_token: str,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
) -> PublicTokenTrackingResponse:
    token = db.scalar(select(QueueToken).where(QueueToken.tracking_token == tracking_token))
    if not token:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Tracking token not found")
    queue = db.get(Queue, token.queue_id)
    assert queue is not None
    updated = transition_token(db, token=token, target_status=TokenStatus.CANCELLED)
    background_tasks.add_task(_broadcast_queue_and_tokens, db, queue, updated)
    return build_public_tracking(db, updated)
