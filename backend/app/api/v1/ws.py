from fastapi import APIRouter, Depends, Query, WebSocket, WebSocketDisconnect, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.permissions import get_authorized_business
from app.core.security import decode_token
from app.db.session import get_db
from app.models.queue import Queue, QueueToken
from app.models.user import User
from app.services.queue_service import build_public_queue_info, build_public_tracking
from app.websocket.manager import ws_manager

router = APIRouter(tags=["WebSockets"])


@router.websocket("/ws/queues/{public_code}")
async def queue_websocket(
    websocket: WebSocket,
    public_code: str,
    db: Session = Depends(get_db),
) -> None:
    room = f"queue:{public_code}"
    await ws_manager.connect(room, websocket)
    try:
        queue = db.scalar(select(Queue).where(Queue.public_code == public_code))
        if queue:
            await websocket.send_json(
                {
                    "type": "queue_snapshot",
                    "queue": build_public_queue_info(db, queue).model_dump(mode="json"),
                }
            )
        while True:
            msg = await websocket.receive_text()
            if msg == "ping":
                await websocket.send_text("pong")
    except WebSocketDisconnect:
        ws_manager.disconnect(room, websocket)


@router.websocket("/ws/tokens/{tracking_token}")
async def token_websocket(
    websocket: WebSocket,
    tracking_token: str,
    db: Session = Depends(get_db),
) -> None:
    room = f"token:{tracking_token}"
    await ws_manager.connect(room, websocket)
    try:
        token = db.scalar(select(QueueToken).where(QueueToken.tracking_token == tracking_token))
        if token:
            await websocket.send_json(
                {
                    "type": "token_snapshot",
                    "token": build_public_tracking(db, token).model_dump(mode="json"),
                }
            )
        while True:
            msg = await websocket.receive_text()
            if msg == "ping":
                await websocket.send_text("pong")
    except WebSocketDisconnect:
        ws_manager.disconnect(room, websocket)


@router.websocket("/ws/businesses/{business_id}")
async def business_websocket(
    websocket: WebSocket,
    business_id: int,
    token: str = Query(...),
    db: Session = Depends(get_db),
) -> None:
    try:
        payload = decode_token(token)
        user_id = int(payload["sub"])
        user = db.get(User, user_id)
        if not user or not user.is_active:
            await websocket.close(code=status.WS_1008_POLICY_VIOLATION)
            return
        get_authorized_business(db, user, business_id)
    except Exception:
        await websocket.close(code=status.WS_1008_POLICY_VIOLATION)
        return

    room = f"business:{business_id}"
    await ws_manager.connect(room, websocket)
    try:
        await websocket.send_json({"type": "connected", "business_id": business_id})
        while True:
            msg = await websocket.receive_text()
            if msg == "ping":
                await websocket.send_text("pong")
    except WebSocketDisconnect:
        ws_manager.disconnect(room, websocket)
