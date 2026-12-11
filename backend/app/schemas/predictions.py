from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, model_validator

from app.schemas.common import ORMModel

FEATURE_ORDER = (
    "inlet_mean",
    "inlet_std",
    "inlet_min",
    "inlet_max",
    "outlet_mean",
    "outlet_std",
    "outlet_min",
    "outlet_max",
    "power_mean",
    "power_std",
    "power_min",
    "power_max",
)


class EngineeredFeatureStep(BaseModel):
    model_config = ConfigDict(extra="forbid")

    inlet_mean: float = Field(allow_inf_nan=False)
    inlet_std: float = Field(ge=0, allow_inf_nan=False)
    inlet_min: float = Field(allow_inf_nan=False)
    inlet_max: float = Field(allow_inf_nan=False)
    outlet_mean: float = Field(allow_inf_nan=False)
    outlet_std: float = Field(ge=0, allow_inf_nan=False)
    outlet_min: float = Field(allow_inf_nan=False)
    outlet_max: float = Field(allow_inf_nan=False)
    power_mean: float = Field(allow_inf_nan=False)
    power_std: float = Field(ge=0, allow_inf_nan=False)
    power_min: float = Field(allow_inf_nan=False)
    power_max: float = Field(allow_inf_nan=False)

    @model_validator(mode="after")
    def validate_aggregate_ranges(self) -> "EngineeredFeatureStep":
        for prefix in ("inlet", "outlet", "power"):
            minimum = getattr(self, f"{prefix}_min")
            mean = getattr(self, f"{prefix}_mean")
            maximum = getattr(self, f"{prefix}_max")
            if minimum > mean or mean > maximum:
                raise ValueError(f"{prefix} mean must be between its minimum and maximum")
        if self.power_min < 0:
            raise ValueError("power statistics cannot be negative")
        return self

    def as_ordered_values(self) -> list[float]:
        return [getattr(self, name) for name in FEATURE_ORDER]


class ForecastRequest(BaseModel):
    history: list[EngineeredFeatureStep] = Field(
        min_length=12,
        max_length=12,
        description=(
            "Exactly 12 chronological model-ready feature steps from actual sensor "
            "aggregates; each step uses the feature field order defined by this schema."
        ),
    )
    history_start: datetime | None = None
    history_end: datetime | None = None


class PredictionResponse(ORMModel):
    id: int
    forecast_30m_c: float
    forecast_60m_c: float
    history_start: datetime | None
    history_end: datetime | None
    created_at: datetime


class EvaluationMetrics(BaseModel):
    mae: float
    rmse: float
    r2: float


class ModelMetricsResponse(BaseModel):
    forecast_30min: EvaluationMetrics
    forecast_60min: EvaluationMetrics
    source: str
