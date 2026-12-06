"""Weather risk along a timed route for one departure time."""

from __future__ import annotations

from datetime import datetime, timedelta

from ...domain.ranking import RiskSegment, RouteSummary, summarize
from ...domain.risk import assess_conditions, risk_level
from ..weather import HourlySeries, WeatherSample
from .inputs import PlanInput
from .timing import Cell, TimedRoute

Forecasts = dict[Cell, HourlySeries]


def sample_for(series: Forecasts, cell: Cell, when: datetime) -> WeatherSample | None:
    s = series.get(cell)
    return s.at(when) if s else None


def evaluate(
    route: TimedRoute,
    inp: PlanInput,
    series: Forecasts,
    offset_s: float = 0,
    detailed: bool = True,
) -> tuple[list[dict], RouteSummary]:
    """Risk at every checkpoint for a departure shifted by `offset_s` seconds.

    With `detailed=False` only the summary is built (the departure advisor needs nothing else).
    """
    departure = inp.departure_at + timedelta(seconds=offset_s)
    segments, checkpoints = [], []
    for tc in route.checkpoints:
        eta = departure + timedelta(seconds=tc.elapsed_s)
        sample = sample_for(series, tc.cell, eta)
        if sample is None:
            level, reasons = None, ["Weather unavailable"]
        elif not detailed:
            level = risk_level(
                sample.wind_mph, sample.rain_in_hr, sample.snow_in_hr, inp.load_weight_lb
            )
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
