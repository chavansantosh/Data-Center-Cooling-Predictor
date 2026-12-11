from functools import lru_cache
from pathlib import Path
from typing import Literal

from pydantic import Field, ValidationInfo, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

PROJECT_ROOT = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=PROJECT_ROOT / ".env",
        env_file_encoding="utf-8",
        extra="ignore",
        enable_decoding=False,
    )

    app_name: str = "Data Center Cooling Prediction API"
    api_v1_prefix: str = "/api/v1"
    database_url: str = f"sqlite:///{(PROJECT_ROOT / 'app' / 'data' / 'cooling.db').as_posix()}"
    jwt_secret_key: str | None = None
    jwt_algorithm: Literal["HS256"] = "HS256"
    access_token_expire_minutes: int = Field(default=30, gt=0, le=1440)
    cors_origins: list[str] = Field(
        default_factory=lambda: [
            "http://localhost:3000",
            "http://localhost:5173",
        ]
    )
    model_dir: Path = PROJECT_ROOT / "models"
    evaluation_report_path: Path = (
        PROJECT_ROOT / "reports" / "final_ann_evaluation_metrics.csv"
    )
    alert_warning_threshold_c: float = Field(default=28.0, allow_inf_nan=False)
    alert_critical_threshold_c: float = Field(default=32.0, allow_inf_nan=False)

    @field_validator("cors_origins", mode="before")
    @classmethod
    def parse_cors_origins(cls, value: str | list[str]) -> list[str]:
        if isinstance(value, str):
            return [origin.strip() for origin in value.split(",") if origin.strip()]
        return value

    @field_validator("alert_critical_threshold_c")
    @classmethod
    def critical_threshold_above_warning(
        cls, value: float, info: ValidationInfo
    ) -> float:
        warning = info.data.get("alert_warning_threshold_c")
        if warning is not None and value <= warning:
            raise ValueError("Critical threshold must exceed warning threshold")
        return value


@lru_cache
def get_settings() -> Settings:
    return Settings()
