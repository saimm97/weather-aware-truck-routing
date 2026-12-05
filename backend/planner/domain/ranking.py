"""Route summaries and the recommendation order required by the assessment.

Order (best first):
  0. Fewest No Travel miles (a No Travel stretch is worse than any Severe stretch)
  1. Fewest Severe miles
  2. Fewest High miles
  3. Lowest average risk (mile-weighted, Low=0 ... No Travel=4)
  4. Shortest travel time
"""

from __future__ import annotations

from collections.abc import Iterable
from dataclasses import dataclass

from .risk import RiskLevel

MILES_EPSILON = 0.05  # treat differences under ~260 ft as a tie (floating point noise)
AVG_RISK_DECIMALS = 3


@dataclass(frozen=True)
class RiskSegment:
    miles: float
    level: RiskLevel | None


@dataclass(frozen=True)
class RouteSummary:
    route_id: str
    duration_s: float
    distance_miles: float
    no_travel_miles: float
    severe_miles: float
    high_miles: float
    moderate_miles: float
    low_miles: float
    unknown_miles: float
    avg_risk: float
    max_level: RiskLevel

    def sort_key(self) -> tuple[float, float, float, float, float]:
        return (
            round(self.no_travel_miles / MILES_EPSILON),
            round(self.severe_miles / MILES_EPSILON),
            round(self.high_miles / MILES_EPSILON),
            round(self.avg_risk, AVG_RISK_DECIMALS),
            self.duration_s,
        )


def summarize(route_id: str, segments: Iterable[RiskSegment], duration_s: float) -> RouteSummary:
    by_level = {level: 0.0 for level in RiskLevel}
    unknown = 0.0
    for seg in segments:
        if seg.level is None:
            unknown += seg.miles
        else:
            by_level[seg.level] += seg.miles
    known = sum(by_level.values())
    avg = sum(level.value * miles for level, miles in by_level.items()) / known if known else 0.0
    max_level = max((lvl for lvl, miles in by_level.items() if miles > 0), default=RiskLevel.LOW)
    return RouteSummary(
        route_id=route_id,
        duration_s=duration_s,
        distance_miles=known + unknown,
        no_travel_miles=by_level[RiskLevel.NO_TRAVEL],
        severe_miles=by_level[RiskLevel.SEVERE],
        high_miles=by_level[RiskLevel.HIGH],
        moderate_miles=by_level[RiskLevel.MODERATE],
        low_miles=by_level[RiskLevel.LOW],
        unknown_miles=unknown,
        avg_risk=avg,
        max_level=max_level,
    )


def rank(summaries: list[RouteSummary]) -> list[RouteSummary]:
    """Best route first. `sorted` is stable, so full ties keep the provider's order."""
    return sorted(summaries, key=RouteSummary.sort_key)


def _fmt_duration(seconds: float) -> str:
    minutes = round(seconds / 60)
    return f"{minutes // 60}h {minutes % 60:02d}m"


def explain(ranked: list[RouteSummary], labels: dict[str, str]) -> list[str]:
    """Plain-English reasons the first route won, naming the criterion that decided it."""
    if not ranked:
        return []
    best = ranked[0]
    name = labels[best.route_id]
    reasons: list[str] = []
    if len(ranked) == 1:
        return [f"{name} is the only route available."]

    criteria = (
        ("No Travel miles", lambda s: s.no_travel_miles, lambda v: f"{v:.0f} mi"),
        ("Severe miles", lambda s: s.severe_miles, lambda v: f"{v:.0f} mi"),
        ("High miles", lambda s: s.high_miles, lambda v: f"{v:.0f} mi"),
        ("average risk", lambda s: round(s.avg_risk, AVG_RISK_DECIMALS), lambda v: f"{v:.2f}"),
        ("travel time", lambda s: s.duration_s, _fmt_duration),
    )
    for other in ranked[1:]:
        other_name = labels[other.route_id]
        for title, getter, fmt in criteria:
            mine, theirs = getter(best), getter(other)
            if title.endswith("miles") and abs(mine - theirs) < MILES_EPSILON:
                continue
            if mine == theirs:
                continue
            reasons.append(
                f"Beats {other_name} on {title}: {fmt(mine)} vs {fmt(theirs)}"
                + (" (weather risk is tied)" if title == "travel time" else "")
            )
            break
        else:
            reasons.append(f"Ties {other_name} on every criterion; listed first by the provider.")
    return reasons
