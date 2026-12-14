from datetime import datetime
from typing import Optional

from pydantic import BaseModel, ConfigDict, Field

from app.models.enums import QueueEventType, QueueStatus, TokenStatus


class QueueCreateRequest(BaseModel):
    service_id: int
    default_counter_id: Optional[int] = None
    name: str = Field(min_length=2, max_length=120)
    max_capacity: int = Field(default=200, ge=5, le=5000)


class QueueUpdateRequest(BaseModel):
    name: Optional[str] = Field(default=None, min_length=2, max_length=120)
    default_counter_id: Optional[int] = None
    max_capacity: Optional[int] = Field(default=None, ge=5, le=5000)
    status: Optional[QueueStatus] = None


class QueueResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    business_id: int
    service_id: int
    service_name: Optional[str] = None
    service_prefix: Optional[str] = None
    default_counter_id: Optional[int] = None
    name: str
    public_code: str
    status: QueueStatus
    max_capacity: int
    current_sequence: int
    waiting_count: int = 0
    serving_token: Optional[str] = None
    estimated_wait_minutes: int = 0
    created_at: datetime


class JoinQueueRequest(BaseModel):
    customer_name: str = Field(default="Guest", min_length=1, max_length=120)
    customer_phone: Optional[str] = Field(default=None, max_length=30)
    notes: Optional[str] = Field(default=None, max_length=255)
    guest_session_key: Optional[str] = Field(default=None, max_length=80)


class QueueTokenResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    queue_id: int
    business_id: int
    counter_id: Optional[int] = None
    counter_name: Optional[str] = None
    token_number: str
    tracking_token: str
    customer_name: str
    customer_phone: Optional[str] = None
    notes: Optional[str] = None
    status: TokenStatus
    position: int = 0
    people_ahead: int = 0
    estimated_wait_minutes: int = 0
    joined_at: datetime
    called_at: Optional[datetime] = None
    served_at: Optional[datetime] = None
    completed_at: Optional[datetime] = None
    cancelled_at: Optional[datetime] = None


class PublicQueueInfoResponse(BaseModel):
    queue_id: int
    public_code: str
    queue_name: str
    status: QueueStatus
    business_id: int
    business_name: str
    business_category: str
    business_address: Optional[str] = None
    service_name: str
    service_estimated_minutes: int
    waiting_count: int
    currently_serving_token: Optional[str] = None
    estimated_wait_minutes: int
    allow_guest_join: bool


class PublicTokenTrackingResponse(BaseModel):
    tracking_token: str
    token_number: str
    status: TokenStatus
    customer_name: str
    position: int
    people_ahead: int
    currently_serving_token: Optional[str] = None
    estimated_wait_minutes: int
    progress_percent: int
    counter_name: Optional[str] = None
    queue_id: int
    queue_name: str
    queue_status: QueueStatus
    public_code: str
    business_name: str
    business_category: str
    business_address: Optional[str] = None
    joined_at: datetime
    called_at: Optional[datetime] = None
    served_at: Optional[datetime] = None
    completed_at: Optional[datetime] = None
    is_long_wait: bool = False


class CallNextRequest(BaseModel):
    counter_id: Optional[int] = None


class QueueEventResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    queue_id: int
    token_id: Optional[int] = None
    actor_user_id: Optional[int] = None
    event_type: QueueEventType
    from_status: Optional[str] = None
    to_status: Optional[str] = None
    details: Optional[str] = None
    created_at: datetime
