""""Since you last checked" deltas: the pure payload shaping and the
SQLite checkpoints behind it."""

import pytest

from app.snapshot_repository import (
    get_latest_snapshot,
    get_stock_view,
    get_stock_views_for_user,
    save_stock_view,
    save_user_snapshot,
)
from app.stock_service import attach_checked_delta, shape_stock


def test_shape_stock_delta_against_baseline():
    stock = shape_stock("AAPL", {"current_price": 110.0, "attention_score": 42.0}, compare_price=100.0)
    assert stock["delta"] == pytest.approx(10.0)
    assert stock["delta_percent"] == pytest.approx(10.0)
    assert stock["previous_price"] == 100.0


def test_shape_stock_without_baseline_has_no_delta():
    stock = shape_stock("AAPL", {"current_price": 110.0})
    assert stock["delta"] is None
    assert stock["delta_percent"] is None


def test_shape_stock_zero_baseline_does_not_divide_by_zero():
    stock = shape_stock("AAPL", {"current_price": 5.0}, compare_price=0.0)
    assert stock["delta"] == 5.0
    assert stock["delta_percent"] is None


def test_attach_checked_delta_negative_move():
    stock = {}
    view = {"viewed_at": "2026-01-01T00:00:00+00:00", "snapshot": {"current_price": 200.0}}
    attach_checked_delta(stock, 190.0, view)
    assert stock["checked_at"] == view["viewed_at"]
    assert stock["checked_delta"] == pytest.approx(-10.0)
    assert stock["checked_delta_percent"] == pytest.approx(-5.0)


def test_attach_checked_delta_without_view():
    stock = {}
    attach_checked_delta(stock, 190.0, None)
    assert stock == {"checked_at": None, "checked_delta": None, "checked_delta_percent": None}


def test_latest_user_snapshot_wins(db_path):
    assert get_latest_snapshot("alice", db_path=db_path) is None
    save_user_snapshot("alice", {"AAPL": {"current_price": 100.0}}, db_path=db_path)
    save_user_snapshot("alice", {"AAPL": {"current_price": 105.0}}, db_path=db_path)
    latest = get_latest_snapshot("alice", db_path=db_path)
    assert latest["market_snapshot"]["AAPL"]["current_price"] == 105.0


def test_stock_view_is_per_user_and_per_symbol(db_path):
    save_stock_view("alice", "AAPL", {"current_price": 100.0}, db_path=db_path)
    save_stock_view("alice", "AAPL", {"current_price": 101.0}, db_path=db_path)  # overwrite
    save_stock_view("alice", "MSFT", {"current_price": 400.0}, db_path=db_path)
    save_stock_view("bob", "AAPL", {"current_price": 50.0}, db_path=db_path)

    assert get_stock_view("alice", "AAPL", db_path=db_path)["snapshot"]["current_price"] == 101.0
    assert get_stock_view("bob", "AAPL", db_path=db_path)["snapshot"]["current_price"] == 50.0
    assert get_stock_view("carol", "AAPL", db_path=db_path) is None
    assert set(get_stock_views_for_user("alice", db_path=db_path)) == {"AAPL", "MSFT"}
