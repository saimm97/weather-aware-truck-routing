from datetime import UTC, datetime, timedelta

import httpx
import pytest
import respx

from planner.exceptions import UpstreamServiceError
from planner.services.metno import MetNorwayClient, parse_forecast

BASE = "https://met.test"
START = datetime(2026, 12, 5, tzinfo=UTC)


def step(when, wind_ms, temp_c, mm=None, hours=1, symbol="rain"):
    data = {"instant": {"details": {"wind_speed": wind_ms, "air_temperature": temp_c}}}
    if mm is not None:
        data[f"next_{hours}_hours"] = {
            "summary": {"symbol_code": symbol},
            "details": {"precipitation_amount": mm},
        }
    return {"time": when.strftime("%Y-%m-%dT%H:%M:%SZ"), "data": data}


def payload():
    h = lambda n: START + timedelta(hours=n)  # noqa: E731
    return {
        "properties": {
            "timeseries": [
                step(h(2), 10.0, 5.0, mm=2.54),  # 2.54 mm rain falls 02:00-03:00
                step(h(3), 20.0, -2.0, mm=1.0, symbol="heavysnow"),
                step(h(4), 20.0, -2.0, mm=6.0, hours=6, symbol="lightsleet"),  # 6 h block
                step(h(10), 0.0, 0.0),
            ]
        }
    }


def test_parse_maps_onto_open_meteo_hours_and_units():
    s = parse_forecast(payload(), START)
    assert s.source == "MET Norway" and len(s.times) == 6 * 24 + 1
    assert s.wind_mph[1] is None  # before MET's first step
    assert s.wind_mph[2] == pytest.approx(22.37, abs=0.01)  # 10 m/s
    assert s.temp_f[2] == pytest.approx(41.0)
    assert s.rain_in[3] == pytest.approx(0.1)  # hour ending 03:00 holds 02:00-03:00
    assert s.snow_in[3] == 0.0
    assert s.snow_in[4] == pytest.approx(0.7 / 2.54)  # 1 mm water -> 0.7 cm snow
    # 6 h sleet block from 04:00: 1 mm an hour, half rain, half snow
    assert s.rain_in[5] == pytest.approx(0.5 / 25.4)
    assert s.snow_in[10] == pytest.approx(0.5 * 0.7 / 2.54)
    assert s.rain_in[11] is None  # last step has no precipitation block
    assert s.wind_mph[7] == pytest.approx((20 - 20 * 3 / 6) * 2.23694)  # interpolated 04:00-10:00


def test_series_feeds_the_same_lookup_as_open_meteo():
    sample = parse_forecast(payload(), START).at(START + timedelta(hours=2, minutes=30))
    assert sample.rain_in_hr == pytest.approx(0.1) and sample.gust_mph is None


@respx.mock
def test_client_sends_user_agent_and_4_decimals():
    route = respx.get(f"{BASE}/weatherapi/locationforecast/2.0/compact").mock(
        return_value=httpx.Response(200, json=payload())
    )
    got = MetNorwayClient(BASE, user_agent="app/1.0").fetch([(40.123456, -100.0)], START)
    request = route.calls.last.request
    assert request.headers["User-Agent"] == "app/1.0"
    assert request.url.params["lat"] == "40.1235"
    assert (40.123456, -100.0) in got


@respx.mock
def test_client_error_is_friendly():
    respx.get(f"{BASE}/weatherapi/locationforecast/2.0/compact").mock(
        return_value=httpx.Response(429)
    )
    with pytest.raises(UpstreamServiceError, match="busy"):
        MetNorwayClient(BASE).fetch([(40.0, -100.0)], START)


def test_plan_falls_back_to_met_norway_and_says_so():
    from django.core.cache import cache

    from planner.services.planning import PlanInput, build_plan
    from planner.services.tomtom import TomTomClient
    from planner.services.weather import OpenMeteoClient

    from .fakes import straight_route, tomtom_route_json

    cache.clear()
    origin, dest, depart = (41.8781, -87.6298), (43.0389, -87.9065), datetime(2026, 12, 10, 12)
    day = depart.replace(hour=0, tzinfo=UTC)
    steady = {
        "properties": {
            "timeseries": [step(day + timedelta(hours=h), 5.0, 2.0, mm=0.0) for h in range(96)]
        }
    }
    with respx.mock() as mock:
        mock.get(url__startswith="https://tt/routing/").mock(
            return_value=httpx.Response(
                200, json={"routes": [tomtom_route_json(straight_route(origin, dest))]}
            )
        )
        mock.get("https://om/v1/forecast").mock(
            return_value=httpx.Response(429, json={"reason": "Daily API request limit exceeded"})
        )
        mock.get(f"{BASE}/weatherapi/locationforecast/2.0/compact").mock(
            return_value=httpx.Response(200, json=steady)
        )
        plan = build_plan(
            PlanInput(
                origin=origin,
                origin_label="Chicago, IL",
                destination=dest,
                destination_label="Milwaukee, WI",
                departure_at=depart.replace(tzinfo=UTC),
                load_weight_lb=42_000,
                interval_miles=25,
                hos_enabled=False,
            ),
            TomTomClient("k", "https://tt"),
            OpenMeteoClient("https://om", backup=MetNorwayClient(BASE)),
        )
    cache.clear()
    assert plan["meta"]["providers"]["weather"] == "MET Norway"
    assert any("MET Norway" in n for n in plan["notices"])
    assert plan["routes"][0]["summary"]["unknown_miles"] == 0


def test_hour_after_last_hourly_step_uses_an_earlier_6_hour_block():
    # 05:00 has only next_1_hours; 04:00 also carries a 6 h block that covers 05:00-10:00.
    data = payload()
    data["properties"]["timeseries"].insert(
        3, step(START + timedelta(hours=5), 20.0, 5.0, mm=0.0, symbol="cloudy")
    )
    data["properties"]["timeseries"][2]["data"]["next_1_hours"] = {
        "summary": {"symbol_code": "rain"},
        "details": {"precipitation_amount": 0.0},
    }
    s = parse_forecast(data, START)
    assert s.rain_in[7] == pytest.approx(0.5 / 25.4)  # hour 06:00-07:00 from the 04:00 block
