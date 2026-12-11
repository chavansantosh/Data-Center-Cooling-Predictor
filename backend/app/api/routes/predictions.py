import logging
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database.dependencies import get_db
from app.database.models import Prediction
from app.schemas.predictions import ForecastRequest, PredictionResponse
from app.services.alerts import create_threshold_alert
from app.services.historical_features import (
    HistoricalFeatureProviderError,
)
from app.services.prediction import ModelUnavailableError, PredictionInferenceError
from app.utils.auth import get_current_user

logger = logging.getLogger(__name__)
router = APIRouter(
    prefix="/predictions",
    dependencies=[Depends(get_current_user)],
)


def persist_forecast(
    db: Session,
    request: Request,
    *,
    forecast_30m: float,
    forecast_60m: float,
    history_start: datetime | None,
    history_end: datetime | None,
) -> Prediction:
    prediction = Prediction(
        forecast_30m_c=forecast_30m,
        forecast_60m_c=forecast_60m,
        history_start=history_start,
        history_end=history_end,
    )
    db.add(prediction)
    db.flush()
    settings = request.app.state.settings
    for metric, forecast in (
        ("forecast_30m_c", forecast_30m),
        ("forecast_60m_c", forecast_60m),
    ):
        create_threshold_alert(
            db,
            settings,
            source="ann_forecast",
            metric=metric,
            temperature_c=forecast,
            prediction_id=prediction.id,
        )
    db.commit()
    db.refresh(prediction)
    return prediction


@router.post(
    "/forecast",
    response_model=PredictionResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_forecast(
    payload: ForecastRequest,
    request: Request,
    db: Session = Depends(get_db),
) -> Prediction:
    service = request.app.state.prediction_service
    try:
        forecast_30m, forecast_60m = service.forecast(payload.history)
    except ModelUnavailableError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc
    except PredictionInferenceError as exc:
        logger.exception("Could not produce ANN forecast")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="ANN inference failed; no prediction was stored.",
        ) from exc

    return persist_forecast(
        db,
        request,
        forecast_30m=forecast_30m,
        forecast_60m=forecast_60m,
        history_start=payload.history_start,
        history_end=payload.history_end,
    )


@router.post(
    "/forecast/historical",
    response_model=PredictionResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_historical_forecast(
    request: Request,
    db: Session = Depends(get_db),
) -> Prediction:
    try:
        feature_history = request.app.state.historical_feature_provider.load_latest()
    except (FileNotFoundError, HistoricalFeatureProviderError) as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc

    service = request.app.state.prediction_service
    try:
        forecast_30m, forecast_60m = service.forecast(feature_history.history)
    except ModelUnavailableError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc
    except PredictionInferenceError as exc:
        logger.exception("Could not produce ANN forecast for historical features")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="ANN inference failed; no prediction was stored.",
        ) from exc

    return persist_forecast(
        db,
        request,
        forecast_30m=forecast_30m,
        forecast_60m=forecast_60m,
        history_start=feature_history.history_start,
        history_end=feature_history.history_end,
    )


@router.get("/latest", response_model=PredictionResponse)
def latest_prediction(db: Session = Depends(get_db)) -> Prediction:
    prediction = db.scalar(
        select(Prediction).order_by(Prediction.created_at.desc(), Prediction.id.desc())
    )
    if prediction is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No temperature forecast is available.",
        )
    return prediction


@router.get("/history", response_model=list[PredictionResponse])
def prediction_history(
    start: datetime | None = None,
    end: datetime | None = None,
    limit: int = 100,
    offset: int = 0,
    db: Session = Depends(get_db),
) -> list[Prediction]:
    if limit < 1 or limit > 1000 or offset < 0:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="limit must be 1..1000 and offset must be non-negative",
        )
    if start and end and start > end:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="start must be earlier than or equal to end",
        )
    query = select(Prediction)
    if start is not None:
        query = query.where(Prediction.created_at >= start)
    if end is not None:
        query = query.where(Prediction.created_at <= end)
    return list(
        db.scalars(
            query.order_by(Prediction.created_at.desc(), Prediction.id.desc())
            .limit(limit)
            .offset(offset)
        ).all()
    )
