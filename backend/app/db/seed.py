from datetime import datetime, timedelta, timezone
import secrets

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.security import hash_password
from app.db.session import SessionLocal
from app.models.business import (
    Business,
    BusinessMember,
    BusinessSettings,
    Counter,
    Service,
    Staff,
)
from app.models.enums import QueueEventType, QueueStatus, TokenStatus, UserRole
from app.models.queue import Queue, QueueEvent, QueueToken
from app.models.user import User


def seed_demo_data(db: Session) -> dict[str, str]:
    existing = db.scalar(select(User).where(User.email == "owner@willowbrook.demo"))
    if existing:
        return {"status": "already_seeded", "owner_email": existing.email}

    owner = User(
        email="owner@willowbrook.demo",
        full_name="Dr. Clara Vance",
        phone="+15552010",
        password_hash=hash_password("DemoOwner123!"),
        role=UserRole.BUSINESS_OWNER,
    )
    staff_user = User(
        email="staff@willowbrook.demo",
        full_name="Marcus Reid",
        phone="+15552011",
        password_hash=hash_password("DemoStaff123!"),
        role=UserRole.STAFF,
    )
    db.add_all([owner, staff_user])
    db.flush()

    business = Business(
        owner_id=owner.id,
        name="Willowbrook Clinic",
        slug="willowbrook-clinic",
        category="Healthcare",
        description="Modern outpatient clinic with zero-wait digital check-in.",
        address="214 Willowbrook Ave, Suite 100",
        phone="+15552000",
        timezone="UTC",
    )
    db.add(business)
    db.flush()

    db.add_all(
        [
            BusinessMember(business_id=business.id, user_id=owner.id, role=UserRole.BUSINESS_OWNER),
            BusinessMember(business_id=business.id, user_id=staff_user.id, role=UserRole.STAFF),
            BusinessSettings(business_id=business.id, default_service_minutes=9),
        ]
    )

    ctr1 = Counter(business_id=business.id, name="Reception Desk A", counter_number="C1", is_open=True)
    ctr2 = Counter(business_id=business.id, name="Consultation Room 2", counter_number="C2", is_open=True)
    db.add_all([ctr1, ctr2])
    db.flush()

    db.add(
        Staff(
            business_id=business.id,
            user_id=staff_user.id,
            counter_id=ctr1.id,
            title="Senior Care Coordinator",
        )
    )

    svc_general = Service(
        business_id=business.id,
        name="General Consultation",
        description="Standard physician visit",
        code_prefix="A",
        estimated_minutes=10,
    )
    svc_lab = Service(
        business_id=business.id,
        name="Diagnostics & Lab",
        description="Blood draw and rapid vitals",
        code_prefix="L",
        estimated_minutes=7,
    )
    db.add_all([svc_general, svc_lab])
    db.flush()

    q_general = Queue(
        business_id=business.id,
        service_id=svc_general.id,
        default_counter_id=ctr1.id,
        name="General Consultation Queue",
        public_code="willow-a",
        status=QueueStatus.ACTIVE,
        current_sequence=6,
    )
    q_lab = Queue(
        business_id=business.id,
        service_id=svc_lab.id,
        default_counter_id=ctr2.id,
        name="Diagnostics Express",
        public_code="willow-l",
        status=QueueStatus.ACTIVE,
        current_sequence=2,
    )
    db.add_all([q_general, q_lab])
    db.flush()

    now = datetime.now(timezone.utc)
    # Seed 4 completed tokens from earlier today/yesterday + 2 waiting tokens
    historical = [
        ("A-001", "Elena Rostova", TokenStatus.COMPLETED, now - timedelta(hours=3), 6, 8),
        ("A-002", "Noah Kim", TokenStatus.COMPLETED, now - timedelta(hours=2, minutes=30), 8, 9),
        ("A-003", "Priya Patel", TokenStatus.CANCELLED, now - timedelta(hours=2), 14, 0),
        ("A-004", "Liam O'Connor", TokenStatus.COMPLETED, now - timedelta(hours=1), 5, 7),
    ]
    for idx, (num, name, st, joined, wait_m, svc_m) in enumerate(historical, start=1):
        called = joined + timedelta(minutes=wait_m - 1) if st == TokenStatus.COMPLETED else None
        served = joined + timedelta(minutes=wait_m) if st == TokenStatus.COMPLETED else None
        completed = served + timedelta(minutes=svc_m) if served else None
        cancelled = joined + timedelta(minutes=wait_m) if st == TokenStatus.CANCELLED else None
        tok = QueueToken(
            queue_id=q_general.id,
            business_id=business.id,
            counter_id=ctr1.id,
            sequence_date=joined.date(),
            sequence_number=idx,
            token_number=num,
            tracking_token=secrets.token_urlsafe(12),
            customer_name=name,
            status=st,
            joined_at=joined,
            called_at=called,
            served_at=served,
            completed_at=completed,
            cancelled_at=cancelled,
        )
        db.add(tok)

    for idx, (num, name) in enumerate([("A-005", "Sophia Chen"), ("A-006", "David Miller")], start=5):
        tok = QueueToken(
            queue_id=q_general.id,
            business_id=business.id,
            counter_id=ctr1.id,
            sequence_date=now.date(),
            sequence_number=idx,
            token_number=num,
            tracking_token=secrets.token_urlsafe(12),
            customer_name=name,
            status=TokenStatus.WAITING,
            joined_at=now - timedelta(minutes=10 - idx),
        )
        db.add(tok)
        db.flush()
        db.add(
            QueueEvent(
                business_id=business.id,
                queue_id=q_general.id,
                token_id=tok.id,
                event_type=QueueEventType.TOKEN_ISSUED,
                to_status=TokenStatus.WAITING.value,
                details=f"Seeded token {num}",
            )
        )

    db.commit()
    return {"status": "seeded", "public_code": q_general.public_code}


if __name__ == "__main__":
    with SessionLocal() as session:
        print(seed_demo_data(session))
