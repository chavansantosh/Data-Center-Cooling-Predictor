from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.database.dependencies import get_db
from app.database.models import CoolingAlert, Prediction, SensorReading
from app.schemas.alerts import AlertSummary
from app.schemas.predictions import ModelMetricsResponse, PredictionResponse
from app.schemas.sensors import SensorReadingResponse
from app.services.metrics import MetricsReportError, load_evaluation_metrics
from app.utils.auth import get_current_user

router = APIRouter(
    prefix="/dashboard",
    dependencies=[Depends(get_current_user)],
)


@router.get("/summary")
def dashboard_summary(db: Session = Depends(get_db)) -> dict[str, object]:
    latest_reading = db.scalar(
        select(SensorReading).order_by(
            SensorReading.recorded_at.desc(), SensorReading.id.desc()
        )
    )
    latest_prediction = db.scalar(
        select(Prediction).order_by(Prediction.created_at.desc(), Prediction.id.desc())
    )
    total_predictions = db.scalar(select(func.count(Prediction.id))) or 0
    counts = dict(
        db.execute(
            select(CoolingAlert.status, func.count(CoolingAlert.id)).group_by(
                CoolingAlert.status
            )
        ).all()
    )
    return {
        "latest_sensor_reading": (
            SensorReadingResponse.model_validate(latest_reading)
            if latest_reading
            else None
        ),
        "latest_prediction": (
            PredictionResponse.model_validate(latest_prediction)
            if latest_prediction
            else None
        ),
        "total_prediction_count": total_predictions,
        "alerts": AlertSummary(
            total=sum(counts.values()),
            open=counts.get("open", 0),
            acknowledged=counts.get("acknowledged", 0),
            resolved=counts.get("resolved", 0),
        ),
    }


@router.get("/prediction-metrics")
def prediction_metrics(db: Session = Depends(get_db)) -> dict[str, object]:
    total = db.scalar(select(func.count(Prediction.id))) or 0
    recent = db.scalars(
        select(Prediction).order_by(Prediction.created_at.desc()).limit(100)
    ).all()
    return {
        "total_prediction_count": total,
        "history": [PredictionResponse.model_validate(item) for item in recent],
    }


@router.get("/model-metrics", response_model=ModelMetricsResponse)
def model_metrics(request: Request) -> ModelMetricsResponse:
    try:
        return load_evaluation_metrics(request.app.state.settings.evaluation_report_path)
    except MetricsReportError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
