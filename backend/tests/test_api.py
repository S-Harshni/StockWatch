"""End-to-end API journeys against the offline demo market (no network)."""

import jwt

from app.config import DEFAULT_TICKERS, JWT_ALGORITHM
from tests.conftest import login


def test_health_reports_demo_mode(client):
    body = client.get("/health").json()
    assert body["status"] == "ok"
    assert body["demo_mode"] is True


def test_protected_routes_require_a_token(client):
    assert client.get("/watchlist").status_code in (401, 403)
    assert client.get("/watchlist", headers={"Authorization": "Bearer nope"}).status_code == 401


def test_token_signed_with_another_key_is_rejected(client):
    forged = jwt.encode({"sub": "mallory"}, "a-different-signing-key-of-sufficient-length", algorithm=JWT_ALGORITHM)
    res = client.get("/watchlist", headers={"Authorization": f"Bearer {forged}"})
    assert res.status_code == 401


def test_invalid_user_id_is_rejected(client):
    assert client.post("/auth", json={"user_id": "   "}).status_code == 422
    assert client.post("/auth", json={"user_id": "a" * 41}).status_code == 422
    assert client.post("/auth", json={"user_id": "<script>"}).status_code == 422


def test_guest_login_gets_a_labelled_guest_id(client):
    body = client.post("/auth/guest").json()
    assert body["is_guest"] is True
    assert body["user_id"].startswith("guest-")
    headers = {"Authorization": f"Bearer {body['access_token']}"}
    symbols = [s["symbol"] for s in client.get("/watchlist", headers=headers).json()["stocks"]]
    assert sorted(symbols) == sorted(DEFAULT_TICKERS)


def test_first_login_seeds_watchlist_sorted_by_attention(client):
    headers = login(client, "seed_user")
    body = client.get("/watchlist", headers=headers).json()
    stocks = body["stocks"]
    assert sorted(s["symbol"] for s in stocks) == sorted(DEFAULT_TICKERS)
    scores = [s["attention_score"] for s in stocks]
    assert scores == sorted(scores, reverse=True)
    assert all(s["current_price"] > 0 for s in stocks)
    assert body["data_status"] == "live"


def test_add_and_remove_symbol(client):
    headers = login(client, "editor")
    res = client.post("/watchlist", json={"symbol": " amd "}, headers=headers)
    assert res.status_code == 201
    assert "AMD" in [s["symbol"] for s in res.json()["stocks"]]

    res = client.delete("/watchlist/AMD", headers=headers)
    assert "AMD" not in [s["symbol"] for s in res.json()["stocks"]]

    assert client.post("/watchlist", json={"symbol": "not a ticker"}, headers=headers).status_code == 422


def test_watchlist_delta_is_against_the_login_snapshot(client):
    headers = login(client, "returning")
    before = {s["symbol"]: s["current_price"] for s in client.get("/watchlist", headers=headers).json()["stocks"]}
    client.poll()  # the market moves
    after = client.get("/watchlist", headers=headers).json()["stocks"]
    for stock in after:
        assert stock["previous_price"] == before[stock["symbol"]]
        assert abs(stock["delta"] - round(stock["current_price"] - before[stock["symbol"]], 4)) < 1e-6


def test_stock_detail_compares_against_last_view(client):
    headers = login(client, "viewer")
    first = client.get("/stocks/NFLX", headers=headers).json()
    assert first["last_viewed_at"] is None  # never opened before

    client.poll()
    second = client.get("/stocks/NFLX", headers=headers).json()
    assert second["last_viewed_at"] is not None
    assert second["previous_price"] == first["current_price"]
    assert abs(second["delta"] - round(second["current_price"] - first["current_price"], 4)) < 1e-6


def test_stock_universe_and_insights(client):
    headers = login(client, "browser")
    universe = client.get("/stocks", headers=headers).json()
    assert len(universe["stocks"]) == 25
    aapl = next(s for s in universe["stocks"] if s["symbol"] == "AAPL")
    assert aapl["in_watchlist"] is True

    insights = client.get("/stocks/AAPL/insights", headers=headers).json()
    assert insights["name"] == "Apple Inc"
    assert "AAPL" not in insights["peers"]
    assert insights["news"] and all(item["headline"].startswith("[Demo]") for item in insights["news"])


def test_invalid_symbol_detail_is_400(client):
    headers = login(client, "browser")
    assert client.get("/stocks/!!!", headers=headers).status_code == 400
