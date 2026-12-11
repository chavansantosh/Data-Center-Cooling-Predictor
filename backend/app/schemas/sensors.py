from datetime import datetime

from pydantic import Field

from app.schemas.common import ORMModel


class SensorReadingCreate(ORMModel):
    inlet_temperature_c: float = Field(allow_inf_nan=False)
    outlet_temperature_c: float = Field(allow_inf_nan=False)
    node_power_consumption: float = Field(ge=0, allow_inf_nan=False)
    recorded_at: datetime | None = None


class SensorReadingResponse(ORMModel):
    id: int
    inlet_temperature_c: float
    outlet_temperature_c: float
    node_power_consumption: float
    recorded_at: datetime
    created_at: datetime
