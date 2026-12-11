from datetime import datetime

from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database.dependencies import get_db
from app.database.models import SensorReading
from app.schemas.sensors import SensorReadingCreate, SensorReadingResponse
from app.services.alerts import create_threshold_alert
from app.utils.auth import get_current_user

router = APIRouter(prefix="/sensors", dependencies=[Depends(get_current_user)])


@router.post(
    "/readings",
    response_model=SensorReadingResponse,
    status_code=status.HTTP_201_CREATED,
)
def receive_reading(
    payload: SensorReadingCreate,
    request: Request,
    db: Session = Depends(get_db),
) -> SensorReading:
    reading = SensorReading(
        inlet_temperature_c=payload.inlet_temperature_c,
        outlet_temperature_c=payload.outlet_temperature_c,
        node_power_consumption=payload.node_power_consumption,
        recorded_at=payload.recorded_at or datetime.now(timezone.utc),
    )
    db.add(reading)
    db.flush()
    create_threshold_alert(
        db,
        request.app.state.settings,
        source="sensor",
        metric="inlet_temperature_c",
        temperature_c=reading.inlet_temperature_c,
        sensor_reading_id=reading.id,
    )
    db.commit()
    db.refresh(reading)
    return reading


@router.get("/latest", response_model=list[SensorReadingResponse])
def latest_readings(
    limit: int = Query(default=12, ge=1, le=1000),
    db: Session = Depends(get_db),
) -> list[SensorReading]:
    rows = db.scalars(
        select(SensorReading)
        .order_by(SensorReading.recorded_at.desc(), SensorReading.id.desc())
        .limit(limit)
    ).all()
    return list(reversed(rows))


@router.get("/readings", response_model=list[SensorReadingResponse])
def historical_readings(
    start: datetime | None = None,
    end: datetime | None = None,
    limit: int = Query(default=100, ge=1, le=1000),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
) -> list[SensorReading]:
    if start and end and start > end:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="start must be earlier than or equal to end",
        )
    query = select(SensorReading)
    if start is not None:
        query = query.where(SensorReading.recorded_at >= start)
    if end is not None:
        query = query.where(SensorReading.recorded_at <= end)
    return list(
        db.scalars(
            query.order_by(SensorReading.recorded_at.desc(), SensorReading.id.desc())
            .limit(limit)
            .offset(offset)
        ).all()
    )
