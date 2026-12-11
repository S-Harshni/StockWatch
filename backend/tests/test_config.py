import pytest

from app.config import resolve_jwt_secret


def test_jwt_secret_from_env_is_used():
    assert resolve_jwt_secret("x" * 40, is_production=True) == "x" * 40


def test_production_refuses_missing_secret():
    with pytest.raises(RuntimeError, match="JWT_SECRET is not set"):
        resolve_jwt_secret(None, is_production=True)
    with pytest.raises(RuntimeError):
        resolve_jwt_secret("   ", is_production=True)


def test_production_refuses_short_secret():
    with pytest.raises(RuntimeError, match="at least 32"):
        resolve_jwt_secret("short", is_production=True)


def test_development_falls_back_with_warning(caplog):
    secret = resolve_jwt_secret(None, is_production=False)
    assert secret
    assert "insecure development key" in caplog.text
