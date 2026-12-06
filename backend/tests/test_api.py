from datetime import UTC, datetime, timedelta
from unittest.mock import patch

import httpx
import pytest
import respx
from rest_framework.test import APIClient

from planner.serializers import PlanRequestSerializer
from planner.services.tomtom import TomTomClient
from planner.services.weather import OpenMeteoClient

from .fakes import open_meteo_responder, straight_route, tomtom_route_json

ORIGIN, DEST = (41.88, -87.63), (39.74, -104.99)
TT, OM = "https://tomtom.test", "https://weather.test"


def calm_except_west(lat, lon, t):
    """Calm weather, except a snow band west of -100 lon (affects every route equally)."""
    return {"wind": 15, "rain": 0.0, "snow": 1.5 if lon < -100 else 0.0}


def windy_north(lat, lon, t):
    """Strong wind north of 41.3 lat: the route that bows north should lose."""
    return {"wind": 50 if lat > 41.3 else 10, "rain": 0.0, "snow": 0.0}


@pytest.fixture
def providers():
    with respx.mock(assert_all_called=False) as mock:
        routes = [tomtom_route_json(straight_route(ORIGIN, DEST, bend=b)) for b in (1.5, 0, -1.0)]
        mock.get(url__startswith=f"{TT}/routing/").mock(
            return_value=httpx.Response(200, json={"routes": routes})
        )
        with (
            patch("planner.views.get_tomtom_client", return_value=TomTomClient("k", TT)),
            patch("planner.views.get_weather_client", return_value=OpenMeteoClient(OM)),
        ):
            yield mock


def body(**overrides):
    data = {
        "origin": {"lat": ORIGIN[0], "lon": ORIGIN[1], "label": "Chicago, IL"},
        "destination": {"lat": DEST[0], "lon": DEST[1], "label": "Denver, CO"},
        "departure_at": (datetime.now(UTC) + timedelta(hours=2)).isoformat(),
        "load_weight_lb": 35_000,
        "interval_miles": 25,
    }
    data.update(overrides)
    return data


def test_health():
    assert APIClient().get("/api/health/").json() == {"status": "ok"}


def test_plan_end_to_end(providers):
    providers.get(f"{OM}/v1/forecast").mock(side_effect=open_meteo_responder(windy_north))
    res = APIClient().post("/api/plan/", body(), format="json")
    assert res.status_code == 200, res.content
    plan = res.json()
    assert len(plan["routes"]) == 3
    # Route A bows north into 50 mph wind with a 35,000 lb load -> No Travel -> not recommended.
    route_a = next(r for r in plan["routes"] if r["id"] == "A")
    assert route_a["summary"]["no_travel_miles"] > 0
    assert plan["recommendation"]["route_id"] != "A"
    for r in plan["routes"]:
        cps = r["checkpoints"]
        assert cps[0]["mile"] == 0
        assert sum(c["miles_covered"] for c in cps) == pytest.approx(r["distance_miles"], abs=0.5)
        etas = [c["eta"] for c in cps]
        assert etas == sorted(etas)
    assert len(plan["heatmap"]["cells"]) > 0
    assert all(len(c["level"]) == 49 for c in plan["heatmap"]["cells"])
    assert len(plan["departure_advisor"]["options"]) == 13


def test_interval_changes_checkpoint_spacing(providers):
    providers.get(f"{OM}/v1/forecast").mock(side_effect=open_meteo_responder(calm_except_west))
    counts = {}
    for interval in (10, 50):
        res = APIClient().post("/api/plan/", body(interval_miles=interval), format="json")
        counts[interval] = len(res.json()["routes"][1]["checkpoints"])
    assert counts[10] > counts[50] * 4


@pytest.mark.parametrize(
    ("overrides", "field"),
    [
        ({"load_weight_lb": -1}, "load_weight_lb"),
        ({"load_weight_lb": 90_000}, "load_weight_lb"),
        ({"interval_miles": 15}, "interval_miles"),
        ({"departure_at": "2020-01-01T00:00:00Z"}, "departure_at"),
        ({"departure_at": (datetime.now(UTC) + timedelta(days=9)).isoformat()}, "departure_at"),
        ({"destination": {"lat": ORIGIN[0], "lon": ORIGIN[1]}}, "destination"),
    ],
)
def test_validation_errors(overrides, field):
    res = APIClient().post("/api/plan/", body(**overrides), format="json")
    assert res.status_code == 400
    err = res.json()["error"]
    assert err["code"] == "invalid_request" and field in err["fields"]


def test_geocode_short_query_skips_provider():
    assert APIClient().get("/api/geocode/?q=ab").json() == {"results": []}


def test_serializer_builds_plan_input():
    serializer = PlanRequestSerializer(data=body(hos_enabled=True, interval_miles=10))
    assert serializer.is_valid(), serializer.errors
    inp = serializer.to_plan_input()
    assert inp.origin == ORIGIN and inp.destination == DEST
    assert (inp.origin_label, inp.destination_label) == ("Chicago, IL", "Denver, CO")
    assert (inp.load_weight_lb, inp.interval_miles, inp.hos_enabled) == (35_000, 10, True)
    assert inp.departure_at.tzinfo is not None
