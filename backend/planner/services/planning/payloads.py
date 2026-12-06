"""JSON shapes for routes, the recommendation and notices."""

from __future__ import annotations

from datetime import timedelta

from shapely.geometry import LineString

from ...domain.geo import METERS_PER_MILE, LatLon
from ...domain.ranking import RouteSummary, explain
from .evaluation import Forecasts
from .inputs import PlanInput
from .timing import TimedRoute

GEOMETRY_SIMPLIFY_DEG = 0.0005
RANKING_CRITERIA = [
    "Fewest No Travel miles",
    "Fewest Severe miles",
    "Fewest High miles",
    "Lowest average risk",
    "Shortest travel time",
]


def route_payload(
    route: TimedRoute, inp: PlanInput, checkpoints: list, summary: RouteSummary
) -> dict:
    return {
        "id": route.route_id,
        "label": f"Route {route.route_id}",
        "strategy": route.raw.strategy,
        "geometry": simplified_geometry(route.raw.points),
        "distance_miles": round(route.raw.length_m / METERS_PER_MILE, 1),
        "driving_time_s": round(route.raw.travel_time_s),
        "trip_time_s": round(route.trip_elapsed_s),
        "traffic_delay_s": round(route.raw.traffic_delay_s),
        "departure_at": inp.departure_at.isoformat(),
        "arrival_at": (inp.departure_at + timedelta(seconds=route.trip_elapsed_s)).isoformat(),
        "summary": {
            "no_travel_miles": round(summary.no_travel_miles, 1),
            "severe_miles": round(summary.severe_miles, 1),
            "high_miles": round(summary.high_miles, 1),
            "moderate_miles": round(summary.moderate_miles, 1),
            "low_miles": round(summary.low_miles, 1),
            "unknown_miles": round(summary.unknown_miles, 1),
            "avg_risk": round(summary.avg_risk, 2),
            "max_level": int(summary.max_level),
        },
        "checkpoints": checkpoints,
    }


def simplified_geometry(points: list[LatLon]) -> list[list[float]]:
    """[lon, lat] pairs, simplified to keep the response small without visible change."""
    line = LineString([(lon, lat) for lat, lon in points]).simplify(GEOMETRY_SIMPLIFY_DEG)
    return [[round(x, 5), round(y, 5)] for x, y in line.coords]


def recommendation(best: RouteSummary, ranked: list[RouteSummary], labels: dict) -> dict:
    warnings = []
    if best.no_travel_miles > 0:
        warnings.append(
            "Every route crosses No Travel conditions at this departure time. "
            "Consider the departure advisor below or delay the trip."
        )
    elif best.severe_miles > 0:
        warnings.append("The best route still has Severe weather miles. Drive with caution.")
    return {
        "route_id": best.route_id,
        "headline": f"{labels[best.route_id]} is the safest choice",
        "reasons": explain(ranked, labels),
        "warnings": warnings,
        "criteria": RANKING_CRITERIA,
    }


def notices(
    route_count: int, max_routes: int, summaries: list[RouteSummary], series: Forecasts
) -> list[str]:
    out = []
    if route_count < max_routes:
        out.append(
            f"Only {route_count} distinct truck route(s) exist between these points, "
            "so fewer than 3 options are shown."
        )
    unknown = sum(s.unknown_miles for s in summaries)
    if unknown > 0:
        out.append(
            f"Weather was unavailable for {unknown:.0f} route miles; they are excluded from risk."
        )
    backup = sum(1 for forecast in series.values() if forecast.source != "Open-Meteo")
    if backup:
        out.append(
            f"Weather for {backup} of {len(series)} forecast points comes from MET Norway "
            "(api.met.no, CC BY 4.0), the backup source, because Open-Meteo was not available."
        )
    if any(forecast.stale for forecast in series.values()):
        out.append(
            "The free weather service is busy, so some forecasts are from an earlier fetch "
            "(up to a few hours old). Plan again in a minute for the latest data."
        )
    return out


def weather_sources(series: Forecasts) -> str:
    """Providers behind this plan's forecasts, e.g. "Open-Meteo" or "Open-Meteo + MET Norway"."""
    names = sorted({f.source for f in series.values()}, key=lambda n: n != "Open-Meteo")
    return " + ".join(names or ["Open-Meteo"])
