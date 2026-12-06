"""Bonus: re-score every route for departures over the next 24 h using the cached forecasts."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timedelta

from ...domain.ranking import RouteSummary, rank
from .evaluation import Forecasts, evaluate
from .inputs import PlanInput
from .timing import TimedRoute

ADVISOR_OFFSETS_H = tuple(range(0, 25, 2))


@dataclass(frozen=True)
class AdvisorOption:
    """The best route if the truck left `offset_hours` after the planned departure."""

    offset_hours: int
    departure_at: datetime
    best: RouteSummary

    def risk_key(self) -> tuple:
        # Risk criteria only; travel time barely changes with the departure hour.
        return self.best.sort_key()[:4]

    def as_dict(self) -> dict:
        b = self.best
        return {
            "offset_hours": self.offset_hours,
            "departure_at": self.departure_at.isoformat(),
            "route_id": b.route_id,
            "no_travel_miles": round(b.no_travel_miles, 1),
            "severe_miles": round(b.severe_miles, 1),
            "high_miles": round(b.high_miles, 1),
            "avg_risk": round(b.avg_risk, 2),
            "max_level": int(b.max_level),
        }


def departure_advisor(
    routes: list[TimedRoute], inp: PlanInput, series: Forecasts, labels: dict
) -> dict:
    options = [_option_at(offset_h, routes, inp, series) for offset_h in ADVISOR_OFFSETS_H]
    best = min(options, key=lambda o: (o.risk_key(), o.offset_hours))
    now = options[0].as_dict()
    chosen = best.as_dict()
    if best.offset_hours == 0:
        message = "Leaving now is already the lowest-risk departure in the next 24 hours."
    else:
        message = (
            f"Leaving {best.offset_hours} h later on {labels[best.best.route_id]} "
            f"cuts Severe miles from {now['severe_miles']:.0f} to "
            f"{chosen['severe_miles']:.0f} and High miles from "
            f"{now['high_miles']:.0f} to {chosen['high_miles']:.0f}."
        )
    return {
        "options": [o.as_dict() for o in options],
        "best_offset_hours": best.offset_hours,
        "message": message,
    }


def _option_at(
    offset_h: int, routes: list[TimedRoute], inp: PlanInput, series: Forecasts
) -> AdvisorOption:
    summaries = [
        evaluate(r, inp, series, offset_s=offset_h * 3600, detailed=False)[1] for r in routes
    ]
    return AdvisorOption(
        offset_hours=offset_h,
        departure_at=inp.departure_at + timedelta(hours=offset_h),
        best=rank(summaries)[0],
    )
