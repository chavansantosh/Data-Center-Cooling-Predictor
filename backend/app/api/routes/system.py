from importlib.util import find_spec
import logging

from fastapi import APIRouter, Depends, Request
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.database.dependencies import get_db
from app.services.prediction import ModelUnavailableError
from app.utils.auth import get_current_user

logger = logging.getLogger(__name__)

router = APIRouter(
    prefix="/system",
    dependencies=[Depends(get_current_user)],
)


@router.get("/status")
def system_status(
    request: Request, db: Session = Depends(get_db)
) -> dict[str, object]:
    try:
        db.execute(text("SELECT 1"))
        database_status = "available"
    except SQLAlchemyError:
        database_status = "unavailable"

    settings = request.app.state.settings
    artifacts = {
        name: (settings.model_dir / name).is_file()
        for name in (
            "aggregate_ann_model.keras",
            "aggregate_X_scaler.pkl",
            "aggregate_y_scaler.pkl",
        )
    }
    tensorflow_available = find_spec("tensorflow") is not None
    report_available = settings.evaluation_report_path.is_file()
    try:
        request.app.state.prediction_service.ensure_loaded()
        model_status = "available"
    except ModelUnavailableError as exc:
        logger.warning("ANN model is unavailable: %s", exc)
        model_status = "unavailable"
    ready = (
        database_status == "available"
        and model_status == "available"
        and report_available
    )
    return {
        "status": "ready" if ready else "degraded",
        "database": database_status,
        "model": model_status,
        "model_artifacts": artifacts,
        "tensorflow_installed": tensorflow_available,
        "evaluation_report_available": report_available,
    }
