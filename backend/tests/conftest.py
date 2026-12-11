from collections.abc import Iterator

import pytest
from fastapi.testclient import TestClient

from app.config import PROJECT_ROOT, Settings
from app.database.models import User
from app.main import create_app
from app.utils.security import hash_password


@pytest.fixture
def api(tmp_path) -> Iterator[tuple[TestClient, object]]:
    database_path = (tmp_path / "test.db").as_posix()
    settings = Settings(
        _env_file=None,
        database_url=f"sqlite:///{database_path}",
        jwt_secret_key="test-only-secret-key-that-is-at-least-32-chars",
        model_dir=tmp_path / "missing-models",
        evaluation_report_path=(
            PROJECT_ROOT / "reports" / "final_ann_evaluation_metrics.csv"
        ),
        alert_warning_threshold_c=28.0,
        alert_critical_threshold_c=32.0,
    )
    application = create_app(settings)
    with TestClient(application) as client:
        yield client, application


def create_test_user(application) -> User:
    with application.state.session_factory() as db:
        user = User(
            username="operator",
            email="operator@example.test",
            password_hash=hash_password("test-password-with-sufficient-length"),
            is_admin=True,
        )
        db.add(user)
        db.commit()
        db.refresh(user)
        return user


@pytest.fixture
def authenticated_api(api) -> Iterator[tuple[TestClient, object, str]]:
    client, application = api
    create_test_user(application)
    response = client.post(
        "/api/v1/auth/login",
        json={
            "username_or_email": "operator@example.test",
            "password": "test-password-with-sufficient-length",
        },
    )
    assert response.status_code == 200
    yield client, application, response.json()["access_token"]
