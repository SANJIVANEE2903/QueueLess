from datetime import date, datetime
from typing import Optional

from sqlalchemy import (
    Boolean,
    Date,
    DateTime,
    Enum,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.session import Base
from app.models.enums import NotificationType, QueueEventType, QueueStatus, TokenStatus
from app.models.user import utcnow


def utc_today() -> date:
    return datetime.now().date()


class Queue(Base):
    __tablename__ = "queues"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    business_id: Mapped[int] = mapped_column(
        ForeignKey("businesses.id", ondelete="CASCADE"), nullable=False, index=True
    )
    service_id: Mapped[int] = mapped_column(
        ForeignKey("services.id", ondelete="CASCADE"), nullable=False, index=True
    )
    default_counter_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("counters.id", ondelete="SET NULL"), nullable=True, index=True
    )
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    public_code: Mapped[str] = mapped_column(String(40), unique=True, nullable=False, index=True)
    status: Mapped[QueueStatus] = mapped_column(
        Enum(QueueStatus, values_callable=lambda x: [e.value for e in x]),
        default=QueueStatus.ACTIVE,
        nullable=False,
        index=True,
    )
    max_capacity: Mapped[int] = mapped_column(Integer, default=200, nullable=False)
    current_sequence: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    sequence_date: Mapped[date] = mapped_column(Date, default=utc_today, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False
    )

    business = relationship("Business", back_populates="queues")
    service = relationship("Service", back_populates="queues")
    default_counter = relationship("Counter", back_populates="queues")
    tokens = relationship("QueueToken", back_populates="queue", cascade="all, delete-orphan")
    events = relationship("QueueEvent", back_populates="queue", cascade="all, delete-orphan")


class QueueToken(Base):
    __tablename__ = "queue_tokens"
    __table_args__ = (
        UniqueConstraint("queue_id", "sequence_date", "sequence_number", name="uq_queue_daily_sequence"),
        Index("ix_queue_tokens_queue_status", "queue_id", "status"),
        Index("ix_queue_tokens_guest_active", "queue_id", "guest_session_key", "status"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    queue_id: Mapped[int] = mapped_column(
        ForeignKey("queues.id", ondelete="CASCADE"), nullable=False, index=True
    )
    business_id: Mapped[int] = mapped_column(
        ForeignKey("businesses.id", ondelete="CASCADE"), nullable=False, index=True
    )
    counter_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("counters.id", ondelete="SET NULL"), nullable=True, index=True
    )
    customer_user_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True
    )
    served_by_staff_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("staff.id", ondelete="SET NULL"), nullable=True
    )

    sequence_date: Mapped[date] = mapped_column(Date, default=utc_today, nullable=False)
    sequence_number: Mapped[int] = mapped_column(Integer, nullable=False)
    token_number: Mapped[str] = mapped_column(String(24), nullable=False, index=True)
    tracking_token: Mapped[str] = mapped_column(String(64), unique=True, nullable=False, index=True)
    guest_session_key: Mapped[Optional[str]] = mapped_column(String(80), nullable=True)

    customer_name: Mapped[str] = mapped_column(String(120), default="Guest", nullable=False)
    customer_phone: Mapped[Optional[str]] = mapped_column(String(30), nullable=True)
    notes: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)

    status: Mapped[TokenStatus] = mapped_column(
        Enum(TokenStatus, values_callable=lambda x: [e.value for e in x]),
        default=TokenStatus.WAITING,
        nullable=False,
        index=True,
    )

    joined_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False, index=True)
    called_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    served_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    completed_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    cancelled_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)

    queue = relationship("Queue", back_populates="tokens")
    events = relationship("QueueEvent", back_populates="token", cascade="all, delete-orphan")


class QueueEvent(Base):
    __tablename__ = "queue_events"
    __table_args__ = (Index("ix_queue_events_queue_created", "queue_id", "created_at"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    business_id: Mapped[int] = mapped_column(
        ForeignKey("businesses.id", ondelete="CASCADE"), nullable=False, index=True
    )
    queue_id: Mapped[int] = mapped_column(
        ForeignKey("queues.id", ondelete="CASCADE"), nullable=False, index=True
    )
    token_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("queue_tokens.id", ondelete="CASCADE"), nullable=True, index=True
    )
    actor_user_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    event_type: Mapped[QueueEventType] = mapped_column(
        Enum(QueueEventType, values_callable=lambda x: [e.value for e in x]),
        nullable=False,
        index=True,
    )
    from_status: Mapped[Optional[str]] = mapped_column(String(30), nullable=True)
    to_status: Mapped[Optional[str]] = mapped_column(String(30), nullable=True)
    details: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    queue = relationship("Queue", back_populates="events")
    token = relationship("QueueToken", back_populates="events")


class Notification(Base):
    __tablename__ = "notifications"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    business_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("businesses.id", ondelete="CASCADE"), nullable=True, index=True
    )
    user_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), nullable=True, index=True
    )
    token_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("queue_tokens.id", ondelete="CASCADE"), nullable=True, index=True
    )
    type: Mapped[NotificationType] = mapped_column(
        Enum(NotificationType, values_callable=lambda x: [e.value for e in x]),
        nullable=False,
    )
    title: Mapped[str] = mapped_column(String(150), nullable=False)
    message: Mapped[str] = mapped_column(Text, nullable=False)
    is_read: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    user = relationship("User", back_populates="notifications")
