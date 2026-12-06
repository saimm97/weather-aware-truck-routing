import time
from datetime import UTC, datetime, timedelta

import httpx
import pytest
import respx

from planner.exceptions import UpstreamServiceError
from planner.services.weather import HourlySeries, OpenMeteoClient, parse_location

from .fakes import open_meteo_responder

BASE = "https://weather.test"
T0 = int(datetime(2026, 12, 5, 0, tzinfo=UTC).timestamp())


def series():
    return HourlySeries(
        times=[T0 + h * 3600 for h in range(4)],
        wind_mph=[10.0, 20.0, 30.0, 40.0],
        gust_mph=[None] * 4,
        rain_in=[0.0, 0.1, 0.2, 0.3],
        snow_in=[0.0, 0.0, 0.0, 0.0],
        temp_f=[30.0] * 4,
        weather_code=[0, 0, 0, 0],
    )


def test_wind_uses_nearest_hour_and_precip_uses_containing_bucket():
    # 01:20 -> nearest hour 01:00 for wind; rain bucket is the hour ending 02:00.
    sample = series().at(datetime(2026, 12, 5, 1, 20, tzinfo=UTC))
    assert sample.wind_mph == 20.0
    assert sample.rain_in_hr == 0.2


def test_outside_window_returns_none():
    assert series().at(datetime(2026, 12, 6, tzinfo=UTC)) is None


def test_parse_converts_metric_units():
    payload = {
        "hourly_units": {"rain": "mm", "showers": "mm", "snowfall": "cm"},
        "hourly": {
            "time": [T0],
            "wind_speed_10m": [5.0],
            "wind_gusts_10m": [9.0],
            "rain": [25.4],
            "showers": [0.0],
            "snowfall": [2.54],
            "temperature_2m": [20.0],
            "weather_code": [71],
        },
    }
    s = parse_location(payload)
    assert s.rain_in[0] == pytest.approx(1.0)
    assert s.snow_in[0] == pytest.approx(1.0)


@respx.mock
def test_fetch_batches_and_caches():
    route = respx.get(f"{BASE}/v1/forecast").mock(
        side_effect=open_meteo_responder(lambda lat, lon, t: {"wind": 12, "rain": 0, "snow": 0})
    )
    client = OpenMeteoClient(BASE)
    cells = [(40.0 + i * 0.1, -100.0) for i in range(150)]  # -> 2 batches of <= 100
    start = datetime(2026, 12, 5, tzinfo=UTC)
    first = client.fetch(cells, start)
    assert len(first) == 150 and route.call_count == 2
    client.fetch(cells, start)
    assert route.call_count == 2  # served from cache


CALM = open_meteo_responder(lambda lat, lon, t: {"wind": 12, "rain": 0, "snow": 0})
START = datetime(2026, 12, 5, tzinfo=UTC)


@respx.mock
def test_rate_limit_becomes_friendly_error_after_retries():
    route = respx.get(f"{BASE}/v1/forecast").mock(return_value=httpx.Response(429))
    with pytest.raises(UpstreamServiceError, match="busy"):
        OpenMeteoClient(BASE, retry_delays=(0, 0)).fetch([(40.0, -100.0)], START)
    assert route.call_count == 3  # first try + 2 retries


@respx.mock
def test_rate_limit_retry_recovers():
    route = respx.get(f"{BASE}/v1/forecast")
    route.side_effect = [httpx.Response(429), CALM]
    got = OpenMeteoClient(BASE, retry_delays=(0,)).fetch([(40.0, -100.0)], START)
    assert not got[(40.0, -100.0)].stale and route.call_count == 2


@respx.mock
def test_expired_forecast_is_refreshed_then_used_as_fallback(monkeypatch):
    route = respx.get(f"{BASE}/v1/forecast").mock(side_effect=CALM)
    client = OpenMeteoClient(BASE, cache_seconds=60, retry_delays=())
    cell = (40.0, -100.0)
    client.fetch([cell], START)
    later = time.time() + 120  # past cache_seconds, inside STALE_SECONDS
    monkeypatch.setattr("planner.services.weather.time.time", lambda: later)
    client.fetch([cell], START)
    assert route.call_count == 2  # expired, so fetched again

    later += 120
    route.mock(return_value=httpx.Response(429))
    got = client.fetch([cell], START)
    assert got[cell].stale and got[cell].wind_mph[0] == 12


@respx.mock
def test_no_fallback_means_error():
    respx.get(f"{BASE}/v1/forecast").mock(return_value=httpx.Response(500))
    with pytest.raises(UpstreamServiceError):
        OpenMeteoClient(BASE).fetch([(41.0, -100.0)], START)


def test_hourly_matches_at_for_each_hour():
    """hourly() is a fast path for the heatmap; it must return exactly what at() returns."""
    t0 = int(datetime(2026, 12, 5, tzinfo=UTC).timestamp())
    n = 6
    series = HourlySeries(
        times=[t0 + 3600 * i for i in range(n)],
        wind_mph=[10.0, 20.0, None, 40.0, 50.0, 60.0],
        gust_mph=[None] * n,
        rain_in=[0.0, 0.1, 0.2, 0.3, None, 0.5],
        snow_in=[0.0] * n,
        temp_f=[30.0] * n,
        weather_code=[3.0] * n,
    )
    for start_hour in (-2, 0, 1, 4):
        start = datetime.fromtimestamp(t0 + 3600 * start_hour, UTC)
        expected = [series.at(start + timedelta(hours=h)) for h in range(5)]
        assert series.hourly(start, 5) == expected
    half_past = datetime.fromtimestamp(t0 + 1800, UTC)
    assert series.hourly(half_past, 3) == [
        series.at(half_past + timedelta(hours=h)) for h in range(3)
    ]
