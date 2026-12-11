from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database.dependencies import get_db
from app.database.models import CoolingAlert
from app.schemas.alerts import AlertResponse, AlertStatusUpdate
from app.utils.auth import get_current_user

router = APIRouter(
    prefix="/alerts",
    dependencies=[Depends(get_current_user)],
)


@router.get("/history", response_model=list[AlertResponse])
def alert_history(
    alert_status: str | None = Query(
        default=None, alias="status", pattern="^(open|acknowledged|resolved)$"
    ),
    limit: int = Query(default=100, ge=1, le=1000),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
) -> list[CoolingAlert]:
    query = select(CoolingAlert)
    if alert_status is not None:
        query = query.where(CoolingAlert.status == alert_status)
    return list(
        db.scalars(
            query.order_by(CoolingAlert.created_at.desc(), CoolingAlert.id.desc())
            .limit(limit)
            .offset(offset)
        ).all()
    )


@router.patch("/{alert_id}/status", response_model=AlertResponse)
def update_alert_status(
    alert_id: int,
    payload: AlertStatusUpdate,
    db: Session = Depends(get_db),
) -> CoolingAlert:
    alert = db.get(CoolingAlert, alert_id)
    if alert is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Cooling alert not found.",
        )
    alert.status = payload.status
    alert.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(alert)
    return alert
