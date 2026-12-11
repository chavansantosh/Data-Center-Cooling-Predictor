import logging
from contextlib import asynccontextmanager
from collections.abc import AsyncIterator

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes import alerts, auth, dashboard, health, predictions, sensors, system
from app.config import Settings, get_settings
from app.database.base import Base
from app.database.models import CoolingAlert, Prediction, SensorReading, User
from app.database.session import create_database_engine, create_session_factory
from app.services.historical_features import HistoricalFeatureProvider
from app.services.prediction import PredictionService

logger = logging.getLogger(__name__)
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s %(name)s: %(message)s",
)


def create_app(settings: Settings | None = None) -> FastAPI:
    app_settings = settings or get_settings()
    engine = create_database_engine(app_settings.database_url)
    session_factory = create_session_factory(engine)

    @asynccontextmanager
    async def lifespan(_: FastAPI) -> AsyncIterator[None]:
        Base.metadata.create_all(bind=engine)
        logger.info("Database tables initialized")
        yield
        engine.dispose()

    application = FastAPI(
        title=app_settings.app_name,
        description=(
            "Authenticated APIs for server-temperature forecasting and "
            "threshold-based cooling risk monitoring. The ANN forecasts temperatures; "
            "it is not a trained cooling-failure classifier."
        ),
        version="1.0.0",
        lifespan=lifespan,
    )
    application.state.settings = app_settings
    application.state.engine = engine
    application.state.session_factory = session_factory
    application.state.prediction_service = PredictionService(app_settings.model_dir)
    application.state.historical_feature_provider = HistoricalFeatureProvider()

    application.add_middleware(
        CORSMiddleware,
        allow_origins=app_settings.cors_origins,
        allow_credentials=False,
        allow_methods=["GET", "POST", "PATCH"],
        allow_headers=["Authorization", "Content-Type"],
    )

    for router, tags in (
        (health.router, ["Health"]),
        (auth.router, ["Authentication"]),
        (sensors.router, ["Sensors"]),
        (predictions.router, ["Predictions"]),
        (alerts.router, ["Cooling alerts"]),
        (dashboard.router, ["Dashboard"]),
        (system.router, ["System"]),
    ):
        application.include_router(router, prefix=app_settings.api_v1_prefix, tags=tags)

    @application.get("/", include_in_schema=False)
    def root() -> dict[str, str]:
        return {"message": "Data Center Cooling Prediction API is running"}

    return application


app = create_app()