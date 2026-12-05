from datetime import UTC, datetime

import httpx
import pytest
import respx

from planner.exceptions import NoRouteFound, UpstreamServiceError
from planner.services.tomtom import TomTomClient

from .fakes import straight_route, tomtom_route_json

BASE = "https://tomtom.test"
ORIGIN, DEST = (41.88, -87.63), (39.74, -104.99)
ROUTE_URL = f"{BASE}/routing/1/calculateRoute/41.880000,-87.630000:39.740000,-104.990000/json"


def client():
    return TomTomClient("k", BASE)


@respx.mock
def test_three_alternatives_from_one_call():
    routes = [tomtom_route_json(straight_route(ORIGIN, DEST, bend=b)) for b in (0, 0.8, -0.8)]
    call = respx.get(ROUTE_URL).mock(return_value=httpx.Response(200, json={"routes": routes}))
    result = client().truck_routes(ORIGIN, DEST, datetime.now(UTC), 30_000)
    assert len(result) == 3
    params = call.calls[0].request.url.params
    assert params["travelMode"] == "truck" and params["vehicleWeight"] == "30000"
    assert params["maxAlternatives"] == "2"
    assert result[0].time_anchors  # guidance instructions parsed


@respx.mock
def test_fallback_strategies_fill_missing_alternatives_without_duplicates():
    main = tomtom_route_json(straight_route(ORIGIN, DEST))
    eco_same = tomtom_route_json(straight_route(ORIGIN, DEST))  # duplicate of main -> dropped
    shortest = tomtom_route_json(straight_route(ORIGIN, DEST, bend=1.0))

    def handler(request):
        kind = request.url.params["routeType"]
        body = {"fastest": [main], "eco": [eco_same], "shortest": [shortest]}[kind]
        return httpx.Response(200, json={"routes": body})

    respx.get(ROUTE_URL).mock(side_effect=handler)
    result = client().truck_routes(ORIGIN, DEST, datetime.now(UTC), 30_000)
    assert [r.strategy for r in result] == ["fastest", "shortest"]


@respx.mock
def test_no_route_found():
    respx.get(ROUTE_URL).mock(
        return_value=httpx.Response(400, text='{"detailedError":{"code":"NO_ROUTE_FOUND"}}')
    )
    with pytest.raises(NoRouteFound):
        client().truck_routes(ORIGIN, DEST, datetime.now(UTC), 30_000)


@respx.mock
def test_bad_key_is_upstream_error():
    respx.get(ROUTE_URL).mock(return_value=httpx.Response(403, text="<xml/>"))
    with pytest.raises(UpstreamServiceError, match="API key"):
        client().truck_routes(ORIGIN, DEST, datetime.now(UTC), 30_000)


@respx.mock
def test_geocode_maps_and_dedupes():
    item = {"address": {"freeformAddress": "Chicago, IL"}, "position": {"lat": 41.8, "lon": -87.6}}
    respx.get(url__startswith=f"{BASE}/search/2/geocode/").mock(
        return_value=httpx.Response(200, json={"results": [item, item]})
    )
    assert client().geocode("Chicago") == [{"label": "Chicago, IL", "lat": 41.8, "lon": -87.6}]
