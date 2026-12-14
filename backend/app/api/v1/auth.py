import re
import secrets

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.rate_limit import limit_requests
from app.core.security import (
    create_access_token,
    get_current_user,
    hash_password,
    verify_password,
)
from app.db.session import get_db
from app.models.business import Business, BusinessMember, BusinessSettings
from app.models.enums import UserRole
from app.models.user import User
from app.schemas.auth import (
    AuthTokenResponse,
    BusinessOwnerRegisterRequest,
    LoginRequest,
    UserRegisterRequest,
    UserResponse,
)

router = APIRouter(prefix="/auth", tags=["Authentication"])
settings = get_settings()


def _slugify(value: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", value.lower()).strip("-")
    return slug or f"business-{secrets.token_hex(3)}"


def _resolve_primary_business_id(db: Session, user: User) -> int | None:
    if user.role == UserRole.BUSINESS_OWNER:
        biz = db.scalar(select(Business.id).where(Business.owner_id == user.id))
        if biz is not None:
            return biz
    member_biz = db.scalar(
        select(BusinessMember.business_id).where(
            BusinessMember.user_id == user.id,
            BusinessMember.is_active.is_(True),
        )
    )
    return member_biz


def _build_auth_response(db: Session, user: User) -> AuthTokenResponse:
    business_id = _resolve_primary_business_id(db, user)
    token = create_access_token(
        subject=user.id,
        role=user.role.value,
        extra={"business_id": business_id} if business_id else None,
    )
    user_payload = UserResponse(
        id=user.id,
        email=user.email,
        full_name=user.full_name,
        phone=user.phone,
        role=user.role,
        is_active=user.is_active,
        created_at=user.created_at,
        business_id=business_id,
    )
    return AuthTokenResponse(
        access_token=token,
        expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        user=user_payload,
    )


@router.post(
    "/register",
    response_model=AuthTokenResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(limit_requests("auth_register", settings.RATE_LIMIT_AUTH_PER_MINUTE))],
)
def register_customer(payload: UserRegisterRequest, db: Session = Depends(get_db)) -> AuthTokenResponse:
    existing = db.scalar(select(User).where(User.email == payload.email.lower()))
    if existing:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Email is already registered")

    user = User(
        email=payload.email.lower(),
        full_name=payload.full_name.strip(),
        phone=payload.phone,
        password_hash=hash_password(payload.password),
        role=UserRole.CUSTOMER,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return _build_auth_response(db, user)


@router.post(
    "/register-business",
    response_model=AuthTokenResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(limit_requests("auth_register_biz", settings.RATE_LIMIT_AUTH_PER_MINUTE))],
)
def register_business_owner(
    payload: BusinessOwnerRegisterRequest, db: Session = Depends(get_db)
) -> AuthTokenResponse:
    existing = db.scalar(select(User).where(User.email == payload.email.lower()))
    if existing:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Email is already registered")

    user = User(
        email=payload.email.lower(),
        full_name=payload.full_name.strip(),
        phone=payload.phone,
        password_hash=hash_password(payload.password),
        role=UserRole.BUSINESS_OWNER,
    )
    db.add(user)
    db.flush()

    base_slug = _slugify(payload.business_name)
    slug = base_slug
    if db.scalar(select(Business.id).where(Business.slug == slug)):
        slug = f"{base_slug}-{secrets.token_hex(2)}"

    business = Business(
        owner_id=user.id,
        name=payload.business_name.strip(),
        slug=slug,
        category=payload.category.strip(),
        address=payload.address,
        phone=payload.phone,
        timezone=payload.timezone,
    )
    db.add(business)
    db.flush()

    db.add(BusinessMember(business_id=business.id, user_id=user.id, role=UserRole.BUSINESS_OWNER))
    db.add(BusinessSettings(business_id=business.id))
    db.commit()
    db.refresh(user)
    return _build_auth_response(db, user)


@router.post(
    "/login",
    response_model=AuthTokenResponse,
    dependencies=[Depends(limit_requests("auth_login", settings.RATE_LIMIT_AUTH_PER_MINUTE))],
)
def login(payload: LoginRequest, db: Session = Depends(get_db)) -> AuthTokenResponse:
    user = db.scalar(select(User).where(User.email == payload.email.lower()))
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
        )
    if not user.is_active:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Account is disabled")
    return _build_auth_response(db, user)


@router.get("/me", response_model=UserResponse)
def get_me(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> UserResponse:
    business_id = _resolve_primary_business_id(db, current_user)
    return UserResponse(
        id=current_user.id,
        email=current_user.email,
        full_name=current_user.full_name,
        phone=current_user.phone,
        role=current_user.role,
        is_active=current_user.is_active,
        created_at=current_user.created_at,
        business_id=business_id,
    )
