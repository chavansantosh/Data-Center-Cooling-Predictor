from jose import jwt

from datetime import datetime

from app.database.models import CoolingAlert, Prediction, SensorReading
from app.schemas.predictions import EngineeredFeatureStep
from app.services.historical_features import (
    HistoricalFeatureHistory,
    HistoricalFeatureProviderError,
)


def test_health_and_swagger(api):
    client, _application = api
    health = client.get("/api/v1/health")
    assert health.status_code == 200
    assert health.json()["status"] == "healthy"

    docs = client.get("/docs")
    schema = client.get("/openapi.json")
    assert docs.status_code == 200
    assert schema.status_code == 200
    assert "/api/v1/auth/login" in schema.json()["paths"]


def test_login_current_user_and_invalid_credentials(authenticated_api):
    client, _application, token = authenticated_api
    current = client.get(
        "/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"}
    )
    assert current.status_code == 200
    assert current.json()["username"] == "operator"

    invalid = client.post(
        "/api/v1/auth/login",
        json={"username_or_email": "operator", "password": "incorrect"},
    )
    assert invalid.status_code == 401
    assert client.get(
        "/api/v1/auth/me", headers={"Authorization": "Bearer not-a-token"}
    ).status_code == 401
    expired = jwt.encode(
        {"sub": "1", "exp": 1},
        "test-only-secret-key-that-is-at-least-32-chars",
        algorithm="HS256",
    )
    expired_response = client.get(
        "/api/v1/auth/me", headers={"Authorization": f"Bearer {expired}"}
    )
    assert expired_response.status_code == 401
    assert expired_response.json()["detail"] == "Access token has expired"


def test_sensor_endpoints_are_protected_and_store_readings(authenticated_api):
    client, application, token = authenticated_api
    assert client.get("/api/v1/sensors/latest").status_code == 401

    headers = {"Authorization": f"Bearer {token}"}
    payload = {
        "inlet_temperature_c": 33.2,
        "outlet_temperature_c": 40.1,
        "node_power_consumption": 710.5,
    }
    created = client.post("/api/v1/sensors/readings", json=payload, headers=headers)
    assert created.status_code == 201
    assert created.json()["inlet_temperature_c"] == 33.2
    assert created.json()["recorded_at"] is not None
    assert client.get("/api/v1/sensors/latest", headers=headers).json()[0]["id"] == created.json()["id"]
    assert len(client.get("/api/v1/sensors/readings", headers=headers).json()) == 1
    alert_id = client.get("/api/v1/alerts/history", headers=headers).json()[0]["id"]
    status_update = client.patch(
        f"/api/v1/alerts/{alert_id}/status",
        json={"status": "acknowledged"},
        headers=headers,
    )
    assert status_update.status_code == 200
    assert status_update.json()["status"] == "acknowledged"

    with application.state.session_factory() as db:
        assert db.query(SensorReading).count() == 1
        alert = db.query(CoolingAlert).one()
        assert alert.source == "sensor"
        assert alert.severity == "critical"


def test_forecast_validation_and_unavailable_model(authenticated_api):
    client, _, token = authenticated_api
    headers = {"Authorization": f"Bearer {token}"}

    assert client.post(
        "/api/v1/predictions/forecast",
        json={"history": []},
        headers=headers,
    ).status_code == 422

    step = {
        "inlet_mean": 22.0,
        "inlet_std": 0.2,
        "inlet_min": 21.7,
        "inlet_max": 22.3,
        "outlet_mean": 29.0,
        "outlet_std": 0.2,
        "outlet_min": 28.7,
        "outlet_max": 29.3,
        "power_mean": 700.0,
        "power_std": 5.0,
        "power_min": 690.0,
        "power_max": 710.0,
    }
    invalid_step = {**step, "inlet_mean": 23.0}
    invalid_features = client.post(
        "/api/v1/predictions/forecast",
        json={"history": [invalid_step] * 12},
        headers=headers,
    )
    assert invalid_features.status_code == 422

    response = client.post(
        "/api/v1/predictions/forecast",
        json={"history": [step] * 12},
        headers=headers,
    )
    assert response.status_code == 503
    assert "missing" in response.json()["detail"]
    assert client.get("/api/v1/predictions/latest", headers=headers).status_code == 404


def test_historical_forecast_requires_authentication(authenticated_api):
    client, _application, _token = authenticated_api

    response = client.post("/api/v1/predictions/forecast/historical")

    assert response.status_code == 401


def test_historical_forecast_provider_errors(authenticated_api):
    client, application, token = authenticated_api
    headers = {"Authorization": f"Bearer {token}"}

    class MissingProvider:
        def load_latest(self):
            raise FileNotFoundError("Historical feature dataset is missing")

    application.state.historical_feature_provider = MissingProvider()
    missing_response = client.post(
        "/api/v1/predictions/forecast/historical",
        headers=headers,
    )
    assert missing_response.status_code == 503
    assert "missing" in missing_response.json()["detail"]

    class InvalidProvider:
        def load_latest(self):
            raise HistoricalFeatureProviderError(
                "Historical feature timestamps are out of order."
            )

    application.state.historical_feature_provider = InvalidProvider()
    invalid_response = client.post(
        "/api/v1/predictions/forecast/historical",
        headers=headers,
    )
    assert invalid_response.status_code == 503
    assert "out of order" in invalid_response.json()["detail"]


def test_historical_forecast_success_persistence_and_metadata(authenticated_api):
    client, application, token = authenticated_api
    headers = {"Authorization": f"Bearer {token}"}

    step = EngineeredFeatureStep(
        inlet_mean=22.0,
        inlet_std=0.2,
        inlet_min=21.7,
        inlet_max=22.3,
        outlet_mean=29.0,
        outlet_std=0.2,
        outlet_min=28.7,
        outlet_max=29.3,
        power_mean=700.0,
        power_std=5.0,
        power_min=690.0,
        power_max=710.0,
    )
    history_start = datetime(2019, 12, 31, 21, 0)
    history_end = datetime(2019, 12, 31, 22, 50)

    class HistoricalProvider:
        def load_latest(self):
            return HistoricalFeatureHistory(
                history=[step] * 12,
                history_start=history_start,
                history_end=history_end,
            )

    class ForecastService:
        def __init__(self):
            self.received_history = None

        def forecast(self, history):
            self.received_history = history
            return 30.5, 31.5

    forecast_service = ForecastService()
    application.state.historical_feature_provider = HistoricalProvider()
    application.state.prediction_service = forecast_service

    response = client.post(
        "/api/v1/predictions/forecast/historical",
        headers=headers,
    )

    assert response.status_code == 201
    assert len(forecast_service.received_history) == 12
    assert response.json()["forecast_30m_c"] == 30.5
    assert response.json()["forecast_60m_c"] == 31.5
    assert response.json()["history_start"] == "2019-12-31T21:00:00"
    assert response.json()["history_end"] == "2019-12-31T22:50:00"

    with application.state.session_factory() as db:
        prediction = db.query(Prediction).one()
        assert prediction.forecast_30m_c == 30.5
        assert prediction.forecast_60m_c == 31.5
        assert prediction.history_start == history_start
        assert prediction.history_end == history_end
        alerts = db.query(CoolingAlert).filter(
            CoolingAlert.prediction_id == prediction.id
        ).all()
        assert len(alerts) == 2


def test_model_metrics_are_read_from_report(authenticated_api):
    client, _, token = authenticated_api
    response = client.get(
        "/api/v1/dashboard/model-metrics",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert response.status_code == 200
    assert response.json()["forecast_30min"]["mae"] == 0.22500979635774968
    assert response.json()["forecast_60min"]["r2"] == 0.7589665727652244


def test_system_status_reports_missing_model_artifacts(authenticated_api):
    client, _, token = authenticated_api
    response = client.get(
        "/api/v1/system/status",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert response.status_code == 200
    assert response.json()["status"] == "degraded"
    assert response.json()["model"] == "unavailable"
