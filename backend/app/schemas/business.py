from datetime import datetime
from typing import Optional

from pydantic import BaseModel, ConfigDict, EmailStr, Field


class BusinessResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    owner_id: int
    name: str
    slug: str
    category: str
    description: Optional[str] = None
    address: Optional[str] = None
    phone: Optional[str] = None
    timezone: str
    is_active: bool
    created_at: datetime


class BusinessUpdateRequest(BaseModel):
    name: Optional[str] = Field(default=None, min_length=2, max_length=160)
    category: Optional[str] = Field(default=None, min_length=2, max_length=80)
    description: Optional[str] = Field(default=None, max_length=1000)
    address: Optional[str] = Field(default=None, max_length=255)
    phone: Optional[str] = Field(default=None, max_length=30)
    timezone: Optional[str] = Field(default=None, max_length=64)


class BusinessSettingsResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    business_id: int
    allow_guest_join: bool
    max_queue_size: int
    default_service_minutes: int
    auto_skip_minutes: int
    long_wait_threshold_multiplier: int


class BusinessSettingsUpdateRequest(BaseModel):
    allow_guest_join: Optional[bool] = None
    max_queue_size: Optional[int] = Field(default=None, ge=5, le=5000)
    default_service_minutes: Optional[int] = Field(default=None, ge=1, le=240)
    auto_skip_minutes: Optional[int] = Field(default=None, ge=1, le=120)
    long_wait_threshold_multiplier: Optional[int] = Field(default=None, ge=110, le=400)


class ServiceCreateRequest(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    description: Optional[str] = Field(default=None, max_length=500)
    code_prefix: str = Field(default="A", min_length=1, max_length=6, pattern=r"^[A-Za-z0-9]+$")
    estimated_minutes: int = Field(default=10, ge=1, le=240)


class ServiceUpdateRequest(BaseModel):
    name: Optional[str] = Field(default=None, min_length=2, max_length=120)
    description: Optional[str] = Field(default=None, max_length=500)
    estimated_minutes: Optional[int] = Field(default=None, ge=1, le=240)
    is_active: Optional[bool] = None


class ServiceResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    business_id: int
    name: str
    description: Optional[str] = None
    code_prefix: str
    estimated_minutes: int
    is_active: bool
    created_at: datetime


class CounterCreateRequest(BaseModel):
    name: str = Field(min_length=2, max_length=80)
    counter_number: str = Field(min_length=1, max_length=20)


class CounterUpdateRequest(BaseModel):
    name: Optional[str] = Field(default=None, min_length=2, max_length=80)
    counter_number: Optional[str] = Field(default=None, min_length=1, max_length=20)
    is_open: Optional[bool] = None


class CounterResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    business_id: int
    name: str
    counter_number: str
    is_open: bool
    created_at: datetime


class StaffCreateRequest(BaseModel):
    email: EmailStr
    full_name: str = Field(min_length=2, max_length=150)
    password: str = Field(min_length=8, max_length=128)
    phone: Optional[str] = Field(default=None, max_length=30)
    title: str = Field(default="Service Representative", min_length=2, max_length=80)
    counter_id: Optional[int] = None


class StaffUpdateRequest(BaseModel):
    title: Optional[str] = Field(default=None, min_length=2, max_length=80)
    counter_id: Optional[int] = None
    is_active: Optional[bool] = None


class StaffResponse(BaseModel):
    id: int
    business_id: int
    user_id: int
    email: str
    full_name: str
    phone: Optional[str] = None
    counter_id: Optional[int] = None
    counter_name: Optional[str] = None
    title: str
    is_active: bool
    created_at: datetime
