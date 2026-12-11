"""Test setup: force demo mode (no network) and a throwaway SQLite file
*before* any app module is imported, since config.py reads env at import."""

import os
import tempfile

_tmpdir = tempfile.mkdtemp(prefix="stockwatch-tests-")
os.environ["DB_PATH"] = os.path.join(_tmpdir, "test.db")
os.environ["FINNHUB_API_KEY"] = ""
os.environ["APP_ENV"] = "test"
os.environ["JWT_SECRET"] = "test-secret-key-that-is-long-enough-1234567890"

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from app.database import init_db  # noqa: E402


@pytest.fixture
def db_path(tmp_path):
    path = str(tmp_path / "repo.db")
    init_db(path)
    return path


@pytest.fixture(scope="session")
def client():
    from app.main import app
    from app.poller import poll_all_symbols

    with TestClient(app) as test_client:
        # Fill the market cache deterministically instead of waiting on the
        # background loop's first cycle.
        test_client.portal.call(poll_all_symbols)
        test_client.poll = lambda: test_client.portal.call(poll_all_symbols)
        yield test_client


def login(client, user_id):
    res = client.post("/auth", json={"user_id": user_id})
    assert res.status_code == 200, res.text
    return {"Authorization": f"Bearer {res.json()['access_token']}"}
