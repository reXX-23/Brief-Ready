import pytest
from fastapi.testclient import TestClient

from app.core.config import Settings
from app.main import create_app


@pytest.fixture
def client():
    settings = Settings(_env_file=None, environment="test")
    with TestClient(create_app(settings)) as test_client:
        yield test_client


def test_health(client):
    response = client.get("/api/v1/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_openapi_includes_versioned_health_route(client):
    response = client.get("/openapi.json")

    assert response.status_code == 200
    assert "/api/v1/health" in response.json()["paths"]


@pytest.mark.parametrize(
    ("origin", "allowed"),
    [("http://localhost:3000", True), ("https://untrusted.example", False)],
)
def test_cors_preflight(client, origin, allowed):
    response = client.options(
        "/api/v1/health",
        headers={"Origin": origin, "Access-Control-Request-Method": "GET"},
    )

    if allowed:
        assert response.status_code == 200
        assert response.headers["access-control-allow-origin"] == origin
    else:
        assert response.status_code == 400
        assert "access-control-allow-origin" not in response.headers


def test_environment_settings(monkeypatch):
    monkeypatch.setenv("BRIEFREADY_APP_NAME", "Configured API")
    monkeypatch.setenv("BRIEFREADY_CORS_ORIGINS", '["https://briefready.example"]')

    settings = Settings(_env_file=None)

    assert settings.app_name == "Configured API"
    assert settings.cors_origins == ["https://briefready.example"]
