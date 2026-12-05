"""Orchestrates one trip plan: routes -> checkpoints -> ETAs -> weather -> risk -> ranking."""

from __future__ import annotations

import logging
from dataclasses import dataclass, replace
from datetime import UTC, datetime, timedelta

from shapely.geometry import LineString

from ..domain.eta import build_time_anchors, driving_seconds_at, elapsed_with_hos
from ..domain.geo import METERS_PER_MILE, Checkpoint, LatLon, sample_checkpoints, snap_to_grid
from ..domain.heatmap import corridor_grid
from ..domain.ranking import RiskSegment, RouteSummary, explain, rank, summarize
from ..domain.risk import assess_conditions
from ..exceptions import NoRouteFound
from .tomtom import RawRoute, TomTomClient
from .weather import HourlySeries, OpenMeteoClient, WeatherSample, window_start_for

logger = logging.getLogger(__name__)

TRACTOR_TRAILER_TARE_LB = 33_000
KG_PER_LB = 0.45359237
HEATMAP_HOURS = 48
ADVISOR_OFFSETS_H = tuple(range(0, 25, 2))
ROUTE_IDS = ("A", "B", "C")
GEOMETRY_SIMPLIFY_DEG = 0.0005


@dataclass(frozen=True)
class PlanInput:
    origin: LatLon
    origin_label: str
    destination: LatLon
    destination_label: str
    departure_at: datetime  # timezone-aware
    load_weight_lb: int
    interval_miles: int
    hos_enabled: bool = False


@dataclass
class _TimedCheckpoint:
    checkpoint: Checkpoint
    cell: tuple[float, float]
    elapsed_s: float  # wall-clock seconds from departure (includes HOS stops if enabled)


@dataclass
class _Route:
    route_id: str
    raw: RawRoute
    checkpoints: list[_TimedCheckpoint]
    trip_elapsed_s: float


def build_plan(inp: PlanInput, routing: TomTomClient, weather: OpenMeteoClient) -> dict:
    gross_kg = round((inp.load_weight_lb + TRACTOR_TRAILER_TARE_LB) * KG_PER_LB)
    raw_routes = routing.truck_routes(inp.origin, inp.destination, inp.departure_at, gross_kg)
    if not raw_routes:
        raise NoRouteFound()

    routes = [
        _time_route(route_id, raw, inp)
        for route_id, raw in zip(ROUTE_IDS, raw_routes, strict=False)
    ]

    grid_step, grid_cells = corridor_grid([r.raw.points for r in routes])
    cells = {cp.cell for r in routes for cp in r.checkpoints} | set(grid_cells)
    series = weather.fetch(cells, window_start_for(inp.departure_at))

    route_payloads, summaries = [], []
    for route in routes:
        checkpoints, summary = _evaluate(route, inp, series)
        route_payloads.append(_route_payload(route, inp, checkpoints, summary))
        summaries.append(summary)

    labels = {r.route_id: f"Route {r.route_id}" for r in routes}
    ranked = rank(summaries)
    order = {s.route_id: i + 1 for i, s in enumerate(ranked)}
    best = ranked[0]
    for payload in route_payloads:
        payload["rank"] = order[payload["id"]]
        payload["recommended"] = payload["id"] == best.route_id

    notices = []
    if len(routes) < len(ROUTE_IDS):
        notices.append(
            f"Only {len(routes)} distinct truck route(s) exist between these points, "
            "so fewer than 3 options are shown."
        )
    unknown = sum(s.unknown_miles for s in summaries)
    if unknown > 0:
        notices.append(
            f"Weather was unavailable for {unknown:.0f} route miles; they are excluded from risk."
        )

    return {
        "routes": route_payloads,
        "recommendation": _recommendation(best, ranked, labels),
        "heatmap": _heatmap(grid_step, grid_cells, inp, series),
        "departure_advisor": _departure_advisor(routes, inp, series, labels),
        "notices": notices,
        "meta": {
            "departure_at": inp.departure_at.isoformat(),
            "load_weight_lb": inp.load_weight_lb,
            "interval_miles": inp.interval_miles,
            "hos_enabled": inp.hos_enabled,
            "gross_weight_lb_sent_to_router": inp.load_weight_lb + TRACTOR_TRAILER_TARE_LB,
            "providers": {"routing": "TomTom", "weather": "Open-Meteo"},
            "generated_at": datetime.now(UTC).isoformat(),
        },
    }


def _time_route(route_id: str, raw: RawRoute, inp: PlanInput) -> _Route:
    anchors = build_time_anchors(raw.time_anchors, raw.length_m, raw.travel_time_s)
    checkpoints = sample_checkpoints(raw.points, inp.interval_miles)
    # Geometry miles differ slightly from the provider's official length; rescale so the
    # checkpoint miles add up to the distance we display and match the time anchors.
    scale = (raw.length_m / METERS_PER_MILE) / (checkpoints[-1].mile or 1.0)
    timed = []
    for cp in checkpoints:
        cp = replace(cp, mile=cp.mile * scale, miles_covered=cp.miles_covered * scale)
        driving_s = driving_seconds_at(anchors, cp.mile * METERS_PER_MILE)
        elapsed = elapsed_with_hos(driving_s) if inp.hos_enabled else driving_s
        timed.append(_TimedCheckpoint(cp, snap_to_grid(cp.lat, cp.lon), elapsed))
    trip = elapsed_with_hos(raw.travel_time_s) if inp.hos_enabled else raw.travel_time_s
    return _Route(route_id, raw, timed, trip)


def _sample_for(
    series: dict[tuple[float, float], HourlySeries], cell: tuple[float, float], when: datetime
) -> WeatherSample | None:
    s = series.get(cell)
    return s.at(when) if s else None


def _evaluate(
    route: _Route, inp: PlanInput, series: dict, offset_s: float = 0, detailed: bool = True
) -> tuple[list[dict], RouteSummary]:
    """Risk at every checkpoint for a departure shifted by `offset_s` seconds."""
    departure = inp.departure_at + timedelta(seconds=offset_s)
    segments, checkpoints = [], []
    for tc in route.checkpoints:
        eta = departure + timedelta(seconds=tc.elapsed_s)
        sample = _sample_for(series, tc.cell, eta)
        if sample is None:
            level, reasons = None, ["Weather unavailable"]
        else:
            risk = assess_conditions(
                sample.wind_mph, sample.rain_in_hr, sample.snow_in_hr, inp.load_weight_lb
            )
            level, reasons = risk.level, risk.reasons
        segments.append(RiskSegment(miles=tc.checkpoint.miles_covered, level=level))
        if detailed:
            checkpoints.append(
                {
                    "index": tc.checkpoint.index,
                    "mile": round(tc.checkpoint.mile, 1),
                    "lat": round(tc.checkpoint.lat, 5),
                    "lon": round(tc.checkpoint.lon, 5),
                    "eta": eta.isoformat(),
                    "miles_covered": round(tc.checkpoint.miles_covered, 2),
                    "level": None if level is None else int(level),
                    "reasons": reasons,
                    "weather": None if sample is None else sample.as_dict(),
                }
            )
    return checkpoints, summarize(route.route_id, segments, route.trip_elapsed_s)


def _route_payload(route: _Route, inp: PlanInput, checkpoints: list, summary: RouteSummary) -> dict:
    return {
        "id": route.route_id,
        "label": f"Route {route.route_id}",
        "strategy": route.raw.strategy,
        "geometry": _simplified_geometry(route.raw.points),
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


def _simplified_geometry(points: list[LatLon]) -> list[list[float]]:
    line = LineString([(lon, lat) for lat, lon in points]).simplify(GEOMETRY_SIMPLIFY_DEG)
    return [[round(x, 5), round(y, 5)] for x, y in line.coords]


def _recommendation(best: RouteSummary, ranked: list[RouteSummary], labels: dict) -> dict:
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
        "criteria": [
            "Fewest No Travel miles",
            "Fewest Severe miles",
            "Fewest High miles",
            "Lowest average risk",
            "Shortest travel time",
        ],
    }


def _heatmap(step: float, cells: list, inp: PlanInput, series: dict) -> dict:
    start = inp.departure_at.astimezone(UTC).replace(minute=0, second=0, microsecond=0)
    out = []
    for lat, lon in cells:
        levels, wind, rain, snow = [], [], [], []
        for h in range(HEATMAP_HOURS + 1):
            sample = _sample_for(series, snap_to_grid(lat, lon), start + timedelta(hours=h))
            if sample is None:
                levels.append(None)
                wind.append(None)
                rain.append(None)
                snow.append(None)
                continue
            risk = assess_conditions(
                sample.wind_mph, sample.rain_in_hr, sample.snow_in_hr, inp.load_weight_lb
            )
            levels.append(int(risk.level))
            wind.append(round(sample.wind_mph, 1))
            rain.append(round(sample.rain_in_hr, 3))
            snow.append(round(sample.snow_in_hr, 2))
        out.append(
            {"lat": lat, "lon": lon, "level": levels, "wind": wind, "rain": rain, "snow": snow}
        )
    return {"start": start.isoformat(), "hours": HEATMAP_HOURS, "cell_deg": step, "cells": out}


def _departure_advisor(routes: list[_Route], inp: PlanInput, series: dict, labels: dict) -> dict:
    """Bonus: re-score every route for departures over the next 24 h using cached forecasts."""
    options = []
    for offset_h in ADVISOR_OFFSETS_H:
        summaries = [
            _evaluate(r, inp, series, offset_s=offset_h * 3600, detailed=False)[1] for r in routes
        ]
        best = rank(summaries)[0]
        options.append(
            {
                "offset_hours": offset_h,
                "departure_at": (inp.departure_at + timedelta(hours=offset_h)).isoformat(),
                "route_id": best.route_id,
                "no_travel_miles": round(best.no_travel_miles, 1),
                "severe_miles": round(best.severe_miles, 1),
                "high_miles": round(best.high_miles, 1),
                "avg_risk": round(best.avg_risk, 2),
                "max_level": int(best.max_level),
                "_key": best.sort_key()[:4],  # risk only; travel time is nearly constant
            }
        )
    best_option = min(options, key=lambda o: (o["_key"], o["offset_hours"]))
    now_option = options[0]
    for o in options:
        o.pop("_key")
    if best_option["offset_hours"] == 0:
        message = "Leaving now is already the lowest-risk departure in the next 24 hours."
    else:
        message = (
            f"Leaving {best_option['offset_hours']} h later on {labels[best_option['route_id']]} "
            f"cuts Severe miles from {now_option['severe_miles']:.0f} to "
            f"{best_option['severe_miles']:.0f} and High miles from "
            f"{now_option['high_miles']:.0f} to {best_option['high_miles']:.0f}."
        )
    return {
        "options": options,
        "best_offset_hours": best_option["offset_hours"],
        "message": message,
    }
