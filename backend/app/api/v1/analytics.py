from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.permissions import get_authorized_business
from app.core.security import get_current_user
from app.db.session import get_db
from app.models.user import User
from app.schemas.analytics import AnalyticsSummaryResponse, IntelligenceReportResponse
from app.services.intelligence_service import compute_analytics_summary, compute_queue_intelligence

router = APIRouter(prefix="/businesses/{business_id}", tags=["Analytics & Intelligence"])


@router.get("/analytics", response_model=AnalyticsSummaryResponse)
def get_business_analytics(
    business_id: int,
    days: int = Query(default=7, ge=1, le=90),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> AnalyticsSummaryResponse:
    get_authorized_business(db, current_user, business_id)
    return compute_analytics_summary(db, business_id, days=days)


@router.get("/intelligence", response_model=IntelligenceReportResponse)
def get_business_intelligence(
    business_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> IntelligenceReportResponse:
    get_authorized_business(db, current_user, business_id)
    return compute_queue_intelligence(db, business_id)
