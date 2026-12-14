from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.permissions import get_authorized_business
from app.core.security import get_current_user, hash_password
from app.db.session import get_db
from app.models.business import (
    Business,
    BusinessMember,
    BusinessSettings,
    Counter,
    Service,
    Staff,
)
from app.models.enums import UserRole
from app.models.user import User
from app.schemas.business import (
    BusinessResponse,
    BusinessSettingsResponse,
    BusinessSettingsUpdateRequest,
    BusinessUpdateRequest,
    CounterCreateRequest,
    CounterResponse,
    CounterUpdateRequest,
    ServiceCreateRequest,
    ServiceResponse,
    ServiceUpdateRequest,
    StaffCreateRequest,
    StaffResponse,
    StaffUpdateRequest,
)

router = APIRouter(prefix="/businesses", tags=["Business Management"])


def _to_staff_response(staff: Staff, user: User, counter: Counter | None) -> StaffResponse:
    return StaffResponse(
        id=staff.id,
        business_id=staff.business_id,
        user_id=staff.user_id,
        email=user.email,
        full_name=user.full_name,
        phone=user.phone,
        counter_id=staff.counter_id,
        counter_name=counter.name if counter else None,
        title=staff.title,
        is_active=staff.is_active,
        created_at=staff.created_at,
    )


@router.get("/{business_id}", response_model=BusinessResponse)
def get_business(
    business_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Business:
    return get_authorized_business(db, current_user, business_id)


@router.patch("/{business_id}", response_model=BusinessResponse)
def update_business(
    business_id: int,
    payload: BusinessUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Business:
    business = get_authorized_business(db, current_user, business_id, require_owner=True)
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(business, field, value)
    db.commit()
    db.refresh(business)
    return business


@router.get("/{business_id}/settings", response_model=BusinessSettingsResponse)
def get_business_settings(
    business_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> BusinessSettings:
    get_authorized_business(db, current_user, business_id)
    settings_row = db.scalar(
        select(BusinessSettings).where(BusinessSettings.business_id == business_id)
    )
    if not settings_row:
        settings_row = BusinessSettings(business_id=business_id)
        db.add(settings_row)
        db.commit()
        db.refresh(settings_row)
    return settings_row


@router.patch("/{business_id}/settings", response_model=BusinessSettingsResponse)
def update_business_settings(
    business_id: int,
    payload: BusinessSettingsUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> BusinessSettings:
    get_authorized_business(db, current_user, business_id, require_owner=True)
    settings_row = db.scalar(
        select(BusinessSettings).where(BusinessSettings.business_id == business_id)
    )
    if not settings_row:
        settings_row = BusinessSettings(business_id=business_id)
        db.add(settings_row)
        db.flush()
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(settings_row, field, value)
    db.commit()
    db.refresh(settings_row)
    return settings_row


@router.get("/{business_id}/services", response_model=list[ServiceResponse])
def list_services(
    business_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[Service]:
    get_authorized_business(db, current_user, business_id)
    return list(
        db.scalars(
            select(Service).where(Service.business_id == business_id).order_by(Service.id.asc())
        )
    )


@router.post(
    "/{business_id}/services",
    response_model=ServiceResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_service(
    business_id: int,
    payload: ServiceCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Service:
    get_authorized_business(db, current_user, business_id, require_owner=True)
    prefix = payload.code_prefix.upper()
    existing = db.scalar(
        select(Service).where(Service.business_id == business_id, Service.code_prefix == prefix)
    )
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Service prefix '{prefix}' already exists in this business",
        )
    service = Service(
        business_id=business_id,
        name=payload.name.strip(),
        description=payload.description,
        code_prefix=prefix,
        estimated_minutes=payload.estimated_minutes,
    )
    db.add(service)
    db.commit()
    db.refresh(service)
    return service


@router.patch("/{business_id}/services/{service_id}", response_model=ServiceResponse)
def update_service(
    business_id: int,
    service_id: int,
    payload: ServiceUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Service:
    get_authorized_business(db, current_user, business_id, require_owner=True)
    service = db.scalar(
        select(Service).where(Service.id == service_id, Service.business_id == business_id)
    )
    if not service:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Service not found")
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(service, field, value)
    db.commit()
    db.refresh(service)
    return service


@router.get("/{business_id}/counters", response_model=list[CounterResponse])
def list_counters(
    business_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[Counter]:
    get_authorized_business(db, current_user, business_id)
    return list(
        db.scalars(
            select(Counter).where(Counter.business_id == business_id).order_by(Counter.id.asc())
        )
    )


@router.post(
    "/{business_id}/counters",
    response_model=CounterResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_counter(
    business_id: int,
    payload: CounterCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Counter:
    get_authorized_business(db, current_user, business_id, require_owner=True)
    existing = db.scalar(
        select(Counter).where(Counter.business_id == business_id, Counter.name == payload.name.strip())
    )
    if existing:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Counter name already exists")
    counter = Counter(
        business_id=business_id,
        name=payload.name.strip(),
        counter_number=payload.counter_number.strip(),
    )
    db.add(counter)
    db.commit()
    db.refresh(counter)
    return counter


@router.patch("/{business_id}/counters/{counter_id}", response_model=CounterResponse)
def update_counter(
    business_id: int,
    counter_id: int,
    payload: CounterUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Counter:
    get_authorized_business(db, current_user, business_id)
    counter = db.scalar(
        select(Counter).where(Counter.id == counter_id, Counter.business_id == business_id)
    )
    if not counter:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Counter not found")
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(counter, field, value)
    db.commit()
    db.refresh(counter)
    return counter


@router.get("/{business_id}/staff", response_model=list[StaffResponse])
def list_staff(
    business_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[StaffResponse]:
    get_authorized_business(db, current_user, business_id)
    staff_rows = list(
        db.scalars(select(Staff).where(Staff.business_id == business_id).order_by(Staff.id.asc()))
    )
    results: list[StaffResponse] = []
    for member in staff_rows:
        user = db.get(User, member.user_id)
        counter = db.get(Counter, member.counter_id) if member.counter_id else None
        if user:
            results.append(_to_staff_response(member, user, counter))
    return results


@router.post(
    "/{business_id}/staff",
    response_model=StaffResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_staff(
    business_id: int,
    payload: StaffCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> StaffResponse:
    get_authorized_business(db, current_user, business_id, require_owner=True)

    existing_user = db.scalar(select(User).where(User.email == payload.email.lower()))
    if existing_user:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Email is already registered")

    counter: Counter | None = None
    if payload.counter_id is not None:
        counter = db.scalar(
            select(Counter).where(Counter.id == payload.counter_id, Counter.business_id == business_id)
        )
        if not counter:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Counter not found")

    user = User(
        email=payload.email.lower(),
        full_name=payload.full_name.strip(),
        phone=payload.phone,
        password_hash=hash_password(payload.password),
        role=UserRole.STAFF,
    )
    db.add(user)
    db.flush()

    db.add(BusinessMember(business_id=business_id, user_id=user.id, role=UserRole.STAFF))
    staff = Staff(
        business_id=business_id,
        user_id=user.id,
        counter_id=payload.counter_id,
        title=payload.title.strip(),
    )
    db.add(staff)
    db.commit()
    db.refresh(staff)
    return _to_staff_response(staff, user, counter)


@router.patch("/{business_id}/staff/{staff_id}", response_model=StaffResponse)
def update_staff(
    business_id: int,
    staff_id: int,
    payload: StaffUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> StaffResponse:
    get_authorized_business(db, current_user, business_id, require_owner=True)
    staff = db.scalar(select(Staff).where(Staff.id == staff_id, Staff.business_id == business_id))
    if not staff:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Staff member not found")

    data = payload.model_dump(exclude_unset=True)
    if "counter_id" in data and data["counter_id"] is not None:
        counter = db.scalar(
            select(Counter).where(Counter.id == data["counter_id"], Counter.business_id == business_id)
        )
        if not counter:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Counter not found")
    for field, value in data.items():
        setattr(staff, field, value)
    db.commit()
    db.refresh(staff)
    user = db.get(User, staff.user_id)
    counter = db.get(Counter, staff.counter_id) if staff.counter_id else None
    assert user is not None
    return _to_staff_response(staff, user, counter)
