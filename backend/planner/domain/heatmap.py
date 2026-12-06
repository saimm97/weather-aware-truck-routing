"""Grid of weather sample points covering the corridor around all candidate routes."""

from __future__ import annotations

import math

from shapely.geometry import LineString, Point
from shapely.ops import unary_union
from shapely.prepared import prep

from .geo import LatLon

CORRIDOR_BUFFER_DEG = 0.6
MAX_CELLS = 140
MIN_STEP_DEG = 0.2
SIMPLIFY_DEG = 0.01


def corridor_grid(
    routes: list[list[LatLon]], max_cells: int = MAX_CELLS, buffer_deg: float = CORRIDOR_BUFFER_DEG
) -> tuple[float, list[LatLon]]:
    """Return (grid step in degrees, cell centres as (lat, lon)) inside the trip corridor."""
    # Simplify each route before the union. Alternatives share long stretches of road, and a
    # union of overlapping full-resolution polylines (tens of thousands of points) needs
    # gigabytes of memory. At 0.01 deg (about 1 km) the corridor shape does not change.
    lines = [
        LineString([(lon, lat) for lat, lon in pts]).simplify(SIMPLIFY_DEG)
        for pts in routes
        if len(pts) >= 2
    ]
    if not lines:
        return MIN_STEP_DEG, []
    corridor = unary_union(lines).simplify(SIMPLIFY_DEG).buffer(buffer_deg)
    inside = prep(corridor)
    min_lon, min_lat, max_lon, max_lat = corridor.bounds

    step = max(MIN_STEP_DEG, math.ceil(math.sqrt(corridor.area / max_cells) * 10) / 10)
    while True:
        cells: list[LatLon] = []
        lat = math.floor(min_lat / step) * step
        while lat <= max_lat:
            lon = math.floor(min_lon / step) * step
            while lon <= max_lon:
                if inside.contains(Point(lon, lat)):
                    cells.append((round(lat, 4), round(lon, 4)))
                lon += step
            lat += step
        if len(cells) <= max_cells:
            return step, cells
        step = round(step + 0.1, 1)


def share_route_cells(
    step: float, grid: list[LatLon], route_cells: set[LatLon]
) -> dict[LatLon, LatLon]:
    """Map each heatmap square to the point whose forecast colours it.

    A square that a route passes through reuses the route's own weather cell nearest its
    centre, so the plan fetches that forecast once instead of twice (Open-Meteo counts every
    location as one call). Squares away from the routes keep their own centre point.
    """
    nearest: dict[tuple[int, int], LatLon] = {}
    for cell in sorted(route_cells):
        key = (round(cell[0] / step), round(cell[1] / step))
        centre = (key[0] * step, key[1] * step)
        best = nearest.get(key)
        if best is None or _dist2(cell, centre) < _dist2(best, centre):
            nearest[key] = cell
    return {
        cell: nearest.get((round(cell[0] / step), round(cell[1] / step)), cell) for cell in grid
    }


def _dist2(a: LatLon, b: LatLon) -> float:
    return (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2
