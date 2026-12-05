"""Geometry helpers: distances along a polyline and evenly spaced checkpoints."""

from __future__ import annotations

import math
from bisect import bisect_left
from dataclasses import dataclass

EARTH_RADIUS_MILES = 3958.7613
METERS_PER_MILE = 1609.344

LatLon = tuple[float, float]


def haversine_miles(a: LatLon, b: LatLon) -> float:
    lat1, lon1 = map(math.radians, a)
    lat2, lon2 = map(math.radians, b)
    dlat, dlon = lat2 - lat1, lon2 - lon1
    h = math.sin(dlat / 2) ** 2 + math.cos(lat1) * math.cos(lat2) * math.sin(dlon / 2) ** 2
    return 2 * EARTH_RADIUS_MILES * math.asin(min(1.0, math.sqrt(h)))


def cumulative_miles(points: list[LatLon]) -> list[float]:
    totals = [0.0]
    for prev, cur in zip(points, points[1:], strict=False):
        totals.append(totals[-1] + haversine_miles(prev, cur))
    return totals


def point_at_mile(points: list[LatLon], cumulative: list[float], mile: float) -> LatLon:
    if mile <= 0:
        return points[0]
    if mile >= cumulative[-1]:
        return points[-1]
    i = bisect_left(cumulative, mile)
    start, end = cumulative[i - 1], cumulative[i]
    t = 0.0 if end == start else (mile - start) / (end - start)
    (lat1, lon1), (lat2, lon2) = points[i - 1], points[i]
    return (lat1 + (lat2 - lat1) * t, lon1 + (lon2 - lon1) * t)


@dataclass(frozen=True)
class Checkpoint:
    index: int
    mile: float
    lat: float
    lon: float
    miles_covered: float


def sample_checkpoints(points: list[LatLon], interval_miles: float) -> list[Checkpoint]:
    """Checkpoints at the origin, every `interval_miles`, and the destination.

    Each checkpoint represents the road from halfway to its previous neighbour to halfway to
    its next one, so the `miles_covered` values add up exactly to the route length.
    """
    if len(points) < 2:
        raise ValueError("A route needs at least two points.")
    if interval_miles <= 0:
        raise ValueError("interval_miles must be positive.")

    cumulative = cumulative_miles(points)
    total = cumulative[-1]
    miles = [0.0]
    m = interval_miles
    while m < total - 1e-6:
        miles.append(m)
        m += interval_miles
    if total > 0:
        miles.append(total)

    checkpoints = []
    for i, mile in enumerate(miles):
        left = (mile + miles[i - 1]) / 2 if i > 0 else 0.0
        right = (mile + miles[i + 1]) / 2 if i < len(miles) - 1 else total
        lat, lon = point_at_mile(points, cumulative, mile)
        checkpoints.append(
            Checkpoint(index=i, mile=mile, lat=lat, lon=lon, miles_covered=right - left)
        )
    return checkpoints


def snap_to_grid(lat: float, lon: float, step: float = 0.1) -> LatLon:
    """Group nearby points into one weather cell (0.1 deg ~ 7 miles), so we fetch less."""
    return (round(round(lat / step) * step, 4), round(round(lon / step) * step, 4))
