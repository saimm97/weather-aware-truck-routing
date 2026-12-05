"""Deterministic fake TomTom and Open-Meteo responses for tests (no network, no keys)."""

from datetime import datetime, timedelta
from urllib.parse import parse_qs, urlparse

import httpx

from planner.domain.geo import METERS_PER_MILE, cumulative_miles


def straight_route(origin, destination, n=200, bend=0.0):
    """Points from origin to destination, optionally bowed sideways to make a distinct route."""
    pts = []
    for i in range(n + 1):
        t = i / n
        lat = origin[0] + (destination[0] - origin[0]) * t + bend * 4 * t * (1 - t)
        lon = origin[1] + (destination[1] - origin[1]) * t
        pts.append((lat, lon))
    return pts


def tomtom_route_json(points, mph=55.0):
    cum = cumulative_miles(points)
    length_m = cum[-1] * METERS_PER_MILE
    seconds = cum[-1] / mph * 3600
    instructions = [
        {"routeOffsetInMeters": c * METERS_PER_MILE, "travelTimeInSeconds": c / mph * 3600}
        for c in cum[:: max(1, len(cum) // 10)]
    ]
    return {
        "summary": {
            "lengthInMeters": length_m,
            "travelTimeInSeconds": seconds,
            "trafficDelayInSeconds": 0,
        },
        "legs": [{"points": [{"latitude": a, "longitude": b} for a, b in points]}],
        "guidance": {"instructions": instructions},
    }


def open_meteo_responder(weather_fn):
    """weather_fn(lat, lon, unix_ts) -> dict(wind=, rain=, snow=). Returns an httpx side effect."""

    def handler(request: httpx.Request) -> httpx.Response:
        q = parse_qs(urlparse(str(request.url)).query)
        lats = [float(x) for x in q["latitude"][0].split(",")]
        lons = [float(x) for x in q["longitude"][0].split(",")]
        start = datetime.fromisoformat(q["start_hour"][0] + "+00:00")
        end = datetime.fromisoformat(q["end_hour"][0] + "+00:00")
        hours = int((end - start).total_seconds() // 3600) + 1
        times = [int((start + timedelta(hours=h)).timestamp()) for h in range(hours)]
        locations = []
        for lat, lon in zip(lats, lons, strict=True):
            rows = [weather_fn(lat, lon, t) for t in times]
            locations.append(
                {
                    "latitude": lat,
                    "longitude": lon,
                    "hourly_units": {"rain": "inch", "showers": "inch", "snowfall": "inch"},
                    "hourly": {
                        "time": times,
                        "wind_speed_10m": [r["wind"] for r in rows],
                        "wind_gusts_10m": [r["wind"] * 1.3 for r in rows],
                        "rain": [r["rain"] for r in rows],
                        "showers": [0.0 for _ in rows],
                        "snowfall": [r["snow"] for r in rows],
                        "temperature_2m": [40.0 for _ in rows],
                        "weather_code": [3 for _ in rows],
                    },
                }
            )
        return httpx.Response(200, json=locations if len(locations) > 1 else locations[0])

    return handler
