from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.orm import Session, sessionmaker

from app.db.session import Base
from app.models.business import Business, Counter, Service
from app.models.enums import UserRole
from app.models.queue import Queue
from app.models.user import User
from app.services.queue_service import issue_token


def _setup_queue_context(client: TestClient) -> tuple[dict[str, str], int, int, str]:
    reg = client.post(
        "/api/v1/auth/register-business",
        json={
            "email": "qowner@clinic.com",
            "password": "OwnerPassword123",
            "full_name": "Queue Owner",
            "business_name": "Metro Clinic",
            "category": "Healthcare",
        },
    )
    assert reg.status_code == 201
    token = reg.json()["access_token"]
    biz_id = reg.json()["user"]["business_id"]
    headers = {"Authorization": f"Bearer {token}"}

    svc = client.post(
        f"/api/v1/businesses/{biz_id}/services",
        json={"name": "Consultation", "code_prefix": "C", "estimated_minutes": 8},
        headers=headers,
    )
    assert svc.status_code == 201

    ctr = client.post(
        f"/api/v1/businesses/{biz_id}/counters",
        json={"name": "Counter 1", "counter_number": "1"},
        headers=headers,
    )
    assert ctr.status_code == 201

    q = client.post(
        f"/api/v1/businesses/{biz_id}/queues",
        json={
            "service_id": svc.json()["id"],
            "default_counter_id": ctr.json()["id"],
            "name": "Main Consultation",
        },
        headers=headers,
    )
    assert q.status_code == 201
    return headers, biz_id, q.json()["id"], q.json()["public_code"]


def test_public_join_staff_lifecycle_and_invalid_transitions(client: TestClient) -> None:
    headers, biz_id, queue_id, public_code = _setup_queue_context(client)

    # Public queue info
    pub_info = client.get(f"/api/v1/public/queues/{public_code}")
    assert pub_info.status_code == 200
    assert pub_info.json()["waiting_count"] == 0

    # Two guests join
    j1 = client.post(
        f"/api/v1/public/queues/{public_code}/join",
        json={"customer_name": "Guest One", "guest_session_key": "sess-1"},
    )
    assert j1.status_code == 201
    t1 = j1.json()
    assert t1["token_number"] == "C-001"
    assert t1["position"] == 1

    # Duplicate active token with same guest_session_key blocked
    dup = client.post(
        f"/api/v1/public/queues/{public_code}/join",
        json={"customer_name": "Guest One", "guest_session_key": "sess-1"},
    )
    assert dup.status_code == 409

    j2 = client.post(
        f"/api/v1/public/queues/{public_code}/join",
        json={"customer_name": "Guest Two", "guest_session_key": "sess-2"},
    )
    assert j2.status_code == 201
    assert j2.json()["token_number"] == "C-002"
    assert j2.json()["people_ahead"] == 1

    # Staff calls next -> C-001
    called = client.post(
        f"/api/v1/businesses/{biz_id}/queues/{queue_id}/call-next",
        headers=headers,
    )
    assert called.status_code == 200
    assert called.json()["token_number"] == "C-001"
    assert called.json()["status"] == "called"
    t1_id = called.json()["id"]

    # Invalid transition: cannot complete directly from waiting on C-002
    tokens_list = client.get(
        f"/api/v1/businesses/{biz_id}/queues/{queue_id}/tokens", headers=headers
    ).json()
    t2_id = next(t["id"] for t in tokens_list if t["token_number"] == "C-002")
    bad_trans = client.post(
        f"/api/v1/businesses/{biz_id}/queues/{queue_id}/tokens/{t2_id}/complete",
        headers=headers,
    )
    assert bad_trans.status_code == 409

    # Serve and complete C-001
    assert (
        client.post(
            f"/api/v1/businesses/{biz_id}/queues/{queue_id}/tokens/{t1_id}/serve",
            headers=headers,
        ).json()["status"]
        == "serving"
    )
    assert (
        client.post(
            f"/api/v1/businesses/{biz_id}/queues/{queue_id}/tokens/{t1_id}/complete",
            headers=headers,
        ).json()["status"]
        == "completed"
    )

    # Pause queue blocks public join
    assert (
        client.post(
            f"/api/v1/businesses/{biz_id}/queues/{queue_id}/pause", headers=headers
        ).json()["status"]
        == "paused"
    )
    blocked_join = client.post(
        f"/api/v1/public/queues/{public_code}/join",
        json={"customer_name": "Guest Three"},
    )
    assert blocked_join.status_code == 409

    # Resume and verify QR PNG
    client.post(f"/api/v1/businesses/{biz_id}/queues/{queue_id}/resume", headers=headers)
    qr = client.get(f"/api/v1/businesses/{biz_id}/queues/{queue_id}/qr", headers=headers)
    assert qr.status_code == 200
    assert qr.headers["content-type"] == "image/png"

    # Audit events recorded
    events = client.get(
        f"/api/v1/businesses/{biz_id}/queues/{queue_id}/events", headers=headers
    ).json()
    assert len(events) >= 5


def test_concurrent_token_generation_no_collisions() -> None:
    tmp_dir = Path(".pytest_tmp")
    tmp_dir.mkdir(exist_ok=True)
    db_path = tmp_dir / "concurrent_test.db"
    if db_path.exists():
        db_path.unlink()
    engine = create_engine(
        f"sqlite:///{db_path}",
        connect_args={"check_same_thread": False, "timeout": 30},
        future=True,
    )

    @event.listens_for(engine, "connect")
    def _set_wal(dbapi_connection, _record) -> None:
        cur = dbapi_connection.cursor()
        cur.execute("PRAGMA journal_mode=WAL")
        cur.close()
    Base.metadata.create_all(bind=engine)
    SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine, class_=Session)

    with SessionLocal() as db:
        user = User(
            email="conc@test.com",
            full_name="Conc",
            password_hash="hash",
            role=UserRole.BUSINESS_OWNER,
        )
        db.add(user)
        db.flush()
        biz = Business(owner_id=user.id, name="Conc Biz", slug="conc-biz")
        db.add(biz)
        db.flush()
        svc = Service(business_id=biz.id, name="Svc", code_prefix="X")
        ctr = Counter(business_id=biz.id, name="C1", counter_number="1")
        db.add_all([svc, ctr])
        db.flush()
        q = Queue(
            business_id=biz.id,
            service_id=svc.id,
            default_counter_id=ctr.id,
            name="Conc Queue",
            public_code="conc-q",
        )
        db.add(q)
        db.commit()
        queue_id = q.id

    def _join_one(idx: int) -> str:
        with SessionLocal() as thread_db:
            queue_obj = thread_db.get(Queue, queue_id)
            assert queue_obj is not None
            tok = issue_token(thread_db, queue=queue_obj, customer_name=f"User {idx}")
            return tok.token_number

    with ThreadPoolExecutor(max_workers=8) as pool:
        results = list(pool.map(_join_one, range(12)))

    assert len(set(results)) == 12
    assert sorted(results) == [f"X-{i:03d}" for i in range(1, 13)]
