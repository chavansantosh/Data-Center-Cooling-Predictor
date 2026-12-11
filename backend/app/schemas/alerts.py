from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field

from app.schemas.common import ORMModel

AlertStatus = Literal["open", "acknowledged", "resolved"]


class AlertStatusUpdate(BaseModel):
    status: AlertStatus


class AlertResponse(ORMModel):
    id: int
    source: str
    metric: str
    measured_temperature_c: float
    threshold_c: float
    severity: str
    status: AlertStatus
    message: str
    sensor_reading_id: int | None
    prediction_id: int | None
    created_at: datetime
    updated_at: datetime


class AlertSummary(BaseModel):
    total: int = Field(ge=0)
    open: int = Field(ge=0)
    acknowledged: int = Field(ge=0)
    resolved: int = Field(ge=0)
