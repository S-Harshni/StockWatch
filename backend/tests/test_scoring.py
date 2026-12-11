import pytest

from app.scoring import (
    calculate_attention_score,
    derive_context_tags,
    estimate_current_volume,
    format_volume,
    mock_historical_stats,
)


@pytest.mark.parametrize(
    "value, expected",
    [(None, "—"), (512, "512"), (1_500, "1.5K"), (2_340_000, "2.3M"), (7_250_000_000, "7.25B")],
)
def test_format_volume(value, expected):
    assert format_volume(value) == expected


def test_attention_score_formula():
    # rvol = 2, z = (110 - 100) / 5 = 2, breakout (110 > 105) -> (0.8 + 0.8 + 0.2) * 20 = 36
    result = calculate_attention_score(110.0, 2_000_000, 1_000_000, 100.0, 5.0)
    assert result["rvol"] == pytest.approx(2.0)
    assert result["z_score"] == pytest.approx(2.0)
    assert result["breakout"] == 1.0
    assert result["attention_score"] == pytest.approx(36.0)


def test_attention_score_uses_absolute_z_and_no_breakout_below_band():
    # A sharp drop is as worth a look as a sharp rise, but it isn't a breakout.
    result = calculate_attention_score(90.0, 1_000_000, 1_000_000, 100.0, 5.0)
    assert result["z_score"] == pytest.approx(-2.0)
    assert result["breakout"] == 0.0
    assert result["attention_score"] == pytest.approx((0.4 * 1 + 0.4 * 2) * 20)


def test_attention_score_is_clipped_to_100():
    result = calculate_attention_score(1000.0, 50_000_000, 1_000_000, 100.0, 1.0)
    assert result["attention_score"] == 100.0


def test_attention_score_handles_zero_baselines():
    result = calculate_attention_score(100.0, 1_000_000, 0, 100.0, 0)
    assert result["rvol"] == 0.0
    assert result["z_score"] == 0.0
    assert result["attention_score"] == 0.0


@pytest.mark.parametrize(
    "rvol, z, breakout, expected",
    [
        (1.0, 0.2, 0.0, ["Steady"]),
        (2.5, 0.0, 0.0, ["Volume Surge"]),
        (1.6, 0.0, 0.0, ["Above-Avg Volume"]),
        (1.0, -2.4, 0.0, ["Big Mover"]),
        (1.0, 1.2, 0.0, ["Momentum"]),
        (2.1, 2.1, 1.0, ["Breakout", "Volume Surge", "Big Mover"]),
    ],
)
def test_context_tags(rvol, z, breakout, expected):
    assert derive_context_tags(rvol, z, breakout) == expected


def test_volume_estimate_scales_with_real_activity():
    quiet = {"dp": 0.0, "o": 100.0, "h": 100.0, "l": 100.0}
    busy = {"dp": 6.0, "o": 100.0, "h": 108.0, "l": 100.0}
    baseline = 1_000_000
    quiet_volume = estimate_current_volume("AAPL", quiet, baseline)
    busy_volume = estimate_current_volume("AAPL", busy, baseline)
    # Jitter is +/-10%, the busy multiplier is 1 + 2 + 1 = 4x.
    assert 0.9 * baseline <= quiet_volume <= 1.1 * baseline
    assert busy_volume > 3 * quiet_volume


def test_mock_historical_stats_are_deterministic_and_bounded():
    first = mock_historical_stats("MSFT", 400.0)
    second = mock_historical_stats("MSFT", 400.0)
    assert first == second
    avg_volume, moving_average, std_dev = first
    assert 2e6 <= avg_volume <= 8e6
    assert 380.0 <= moving_average <= 420.0
    assert 4.0 <= std_dev <= 20.0
