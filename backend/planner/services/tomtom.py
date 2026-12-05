"""TomTom client: truck routing with alternatives, and geocoding. The key stays server-side."""

from __future__ import annotations

import logging
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from urllib.parse import quote

import httpx

from ..domain.geo import LatLon, cumulative_miles, haversine_miles, point_at_mile
from ..exceptions import NoRouteFound, UpstreamServiceError

logger = logging.getLogger(__name__)

ROUTE_COUNT = 3
FALLBACK_ROUTE_TYPES = ("eco", "shortest")
DUPLICATE_LENGTH_RATIO = 0.005  
DUPLICATE_MIDPOINT_MILES = 2.0  

@dataclass(frozen=True)
class RawRoute:
    points: list[LatLon]
    length_m: float
    travel_time_s: float
    traffic_delay_s: float
    time_anchors: list[tuple[float, float]]  
    strategy: str


class TomTomClient:
    def __init__(
        self, api_key: str, base_url: str, timeout: float = 20.0, http: httpx.Client | None = None
    ) -> None:
        self.api_key = api_key
        self.base_url = base_url.rstrip("/")
        self.http = http or httpx.Client(timeout=timeout, transport=httpx.HTTPTransport(retries=2))

    # ---------------------------------------------------------------- geocoding
    def geocode(self, query: str, limit: int = 6) -> list[dict]:
        url = f"{self.base_url}/search/2/geocode/{quote(query, safe='')}.json"
        params = {"key": self.api_key, "limit": limit, "countrySet": "US,CA", "language": "en-US"}
        data = self._get(url, params, "geocoding")
        seen: set[str] = set()
        results = []
        for item in data.get("results", []):
            label = item.get("address", {}).get("freeformAddress")
            pos = item.get("position") or {}
            if not label or label in seen or "lat" not in pos:
                continue
            seen.add(label)
            results.append({"label": label, "lat": pos["lat"], "lon": pos["lon"]})
        return results

    # ------------------------------------------------------------------ routing
    def truck_routes(
        self, origin: LatLon, destination: LatLon, depart_at: datetime, gross_weight_kg: int
    ) -> list[RawRoute]:
        """Up to 3 distinct truck routes: TomTom alternatives first, then eco/shortest."""
        routes = self._calculate(origin, destination, depart_at, gross_weight_kg, "fastest", 2)
        for route_type in FALLBACK_ROUTE_TYPES:
            if len(routes) >= ROUTE_COUNT:
                break
            try:
                extra = self._calculate(
                    origin, destination, depart_at, gross_weight_kg, route_type, 0
                )
            except UpstreamServiceError:
                logger.info("Fallback strategy %s failed; continuing", route_type)
                continue
            for candidate in extra:
                if not any(_same_route(candidate, r) for r in routes):
                    routes.append(candidate)
        return routes[:ROUTE_COUNT]

    def _calculate(
        self,
        origin: LatLon,
        destination: LatLon,
        depart_at: datetime,
        gross_weight_kg: int,
        route_type: str,
        max_alternatives: int,
    ) -> list[RawRoute]:
        locations = f"{origin[0]:.6f},{origin[1]:.6f}:{destination[0]:.6f},{destination[1]:.6f}"
        url = f"{self.base_url}/routing/1/calculateRoute/{locations}/json"
        future = depart_at > datetime.now(UTC) + timedelta(minutes=1)
        params = {
            "key": self.api_key,
            "travelMode": "truck",
            "vehicleCommercial": "true",
            "vehicleWeight": gross_weight_kg,
            "routeType": route_type,
            "traffic": "true",
            "departAt": depart_at.isoformat(timespec="seconds") if future else "now",
            "maxAlternatives": max_alternatives,
            "instructionsType": "coded",
            "routeRepresentation": "polyline",
        }
        data = self._get(url, params, "routing")
        routes = [
            _parse_route(r, route_type if i == 0 else "alternative")
            for i, r in enumerate(data.get("routes", []))
        ]
        return [r for r in routes if len(r.points) >= 2]

    def _get(self, url: str, params: dict, purpose: str) -> dict:
        try:
            response = self.http.get(url, params=params)
        except httpx.HTTPError as exc:
            logger.warning("TomTom %s request failed: %s", purpose, exc)
            raise UpstreamServiceError(f"The {purpose} service is unreachable.") from exc
        if response.status_code == 200:
            return response.json()
        body = response.text[:500]
        logger.warning("TomTom %s HTTP %s: %s", purpose, response.status_code, body)
        if purpose == "routing" and "NO_ROUTE_FOUND" in body.upper():
            raise NoRouteFound()
        if response.status_code in (401, 403):
            raise UpstreamServiceError(f"The {purpose} provider rejected the server's API key.")
        if response.status_code == 429:
            raise UpstreamServiceError(f"The {purpose} provider's rate limit was reached.")
        raise UpstreamServiceError(f"The {purpose} service returned an error.")


def _parse_route(route: dict, strategy: str) -> RawRoute:
    points: list[LatLon] = []
    for leg in route.get("legs", []):
        for p in leg.get("points", []):
            pt = (p["latitude"], p["longitude"])
            if not points or points[-1] != pt:
                points.append(pt)
    summary = route.get("summary", {})
    anchors = [
        (float(i["routeOffsetInMeters"]), float(i["travelTimeInSeconds"]))
        for i in route.get("guidance", {}).get("instructions", [])
        if "routeOffsetInMeters" in i and "travelTimeInSeconds" in i
    ]
    return RawRoute(
        points=points,
        length_m=float(summary.get("lengthInMeters", 0)),
        travel_time_s=float(summary.get("travelTimeInSeconds", 0)),
        traffic_delay_s=float(summary.get("trafficDelayInSeconds", 0)),
        time_anchors=anchors,
        strategy=strategy,
    )


def _same_route(a: RawRoute, b: RawRoute) -> bool:
    longest = max(a.length_m, b.length_m) or 1.0
    if abs(a.length_m - b.length_m) / longest > DUPLICATE_LENGTH_RATIO:
        return False
    return haversine_miles(_midpoint(a.points), _midpoint(b.points)) < DUPLICATE_MIDPOINT_MILES


def _midpoint(points: list[LatLon]) -> LatLon:
    cumulative = cumulative_miles(points)
    return point_at_mile(points, cumulative, cumulative[-1] / 2)