"""Weather risk classification, implementing the assessment's risk and load rules exactly.

Band edges: each band includes its lower bound and excludes its upper bound
(e.g. wind 35.0 mph is High, 34.9 mph is Moderate). The table's "No Travel" column is
">1.00" for rain and ">3.0" for snow, so exactly 1.00 in/hr rain and 3.0 in/hr snow
stay Severe. Wind "No Travel" is ">=55 mph", so 55.0 mph is No Travel.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from enum import IntEnum


class RiskLevel(IntEnum):
    LOW = 0
    MODERATE = 1
    HIGH = 2
    SEVERE = 3
    NO_TRAVEL = 4

    @property
    def label(self) -> str:
        return {
            RiskLevel.LOW: "Low",
            RiskLevel.MODERATE: "Moderate",
            RiskLevel.HIGH: "High",
            RiskLevel.SEVERE: "Severe",
            RiskLevel.NO_TRAVEL: "No Travel",
        }[self]


# Upper-exclusive limits for LOW, MODERATE, HIGH. The SEVERE limit is handled per
# condition because the table is ">= 55" for wind but "> 1.00" / "> 3.0" for rain/snow.
WIND_LIMITS_MPH = (25.0, 35.0, 45.0)
WIND_NO_TRAVEL_MPH = 55.0  # >= is No Travel
RAIN_LIMITS_IN_HR = (0.10, 0.25, 0.50)
RAIN_SEVERE_MAX_IN_HR = 1.00  # > is No Travel
SNOW_LIMITS_IN_HR = (0.5, 1.0, 2.0)
SNOW_SEVERE_MAX_IN_HR = 3.0  # > is No Travel

# Load rules
NO_TRAVEL_WIND_HEAVY_MPH = (45.0, 55.0)  # 45-54 mph ...
NO_TRAVEL_WIND_HEAVY_LOAD_LB = 30_000  # ... with load > 30,000 lb -> No Travel
SEVERE_WIND_HEAVY_MPH = (35.0, 45.0)  # 35-44 mph ...
SEVERE_WIND_HEAVY_LOAD_LB = 40_000  # ... with load > 40,000 lb -> Severe


def _banded(value: float, limits: tuple[float, float, float]) -> RiskLevel:
    """LOW/MODERATE/HIGH by upper-exclusive limits, otherwise SEVERE.

    Note: RiskLevel.LOW == 0 is falsy, so never write `_banded(...) or SEVERE`.
    """
    for level, limit in zip(
        (RiskLevel.LOW, RiskLevel.MODERATE, RiskLevel.HIGH), limits, strict=True
    ):
        if value < limit:
            return level
    return RiskLevel.SEVERE


def classify_wind(mph: float) -> RiskLevel:
    if mph >= WIND_NO_TRAVEL_MPH:
        return RiskLevel.NO_TRAVEL
    return _banded(mph, WIND_LIMITS_MPH)


def classify_rain(in_per_hr: float) -> RiskLevel:
    if in_per_hr > RAIN_SEVERE_MAX_IN_HR:
        return RiskLevel.NO_TRAVEL
    return _banded(in_per_hr, RAIN_LIMITS_IN_HR)


def classify_snow(in_per_hr: float) -> RiskLevel:
    if in_per_hr > SNOW_SEVERE_MAX_IN_HR:
        return RiskLevel.NO_TRAVEL
    return _banded(in_per_hr, SNOW_LIMITS_IN_HR)


@dataclass(frozen=True)
class RiskAssessment:
    level: RiskLevel
    reasons: list[str] = field(default_factory=list)


def _load_rule_level(level: RiskLevel, wind_mph: float, load_lb: float) -> RiskLevel:
    """Raise `level` when strong wind meets a heavy load (the assessment's load rules)."""
    lo, hi = NO_TRAVEL_WIND_HEAVY_MPH
    if lo <= wind_mph < hi and load_lb > NO_TRAVEL_WIND_HEAVY_LOAD_LB:
        return RiskLevel.NO_TRAVEL
    lo, hi = SEVERE_WIND_HEAVY_MPH
    if lo <= wind_mph < hi and load_lb > SEVERE_WIND_HEAVY_LOAD_LB and level < RiskLevel.SEVERE:
        return RiskLevel.SEVERE
    return level


def risk_level(wind_mph: float, rain_in_hr: float, snow_in_hr: float, load_lb: float) -> RiskLevel:
    """Same level as assess_conditions(), without building reason strings.

    Used where only the level is kept (heatmap cells, departure advisor): thousands of calls
    per plan.
    """
    level = max(classify_wind(wind_mph), classify_rain(rain_in_hr), classify_snow(snow_in_hr))
    return _load_rule_level(level, wind_mph, load_lb)


def assess_conditions(
    wind_mph: float, rain_in_hr: float, snow_in_hr: float, load_lb: float
) -> RiskAssessment:
    """Overall level = worst of wind, rain and snow, then the load rules may raise it."""
    wind = classify_wind(wind_mph)
    rain = classify_rain(rain_in_hr)
    snow = classify_snow(snow_in_hr)
    level = max(wind, rain, snow)

    reasons: list[str] = []
    if wind > RiskLevel.LOW:
        reasons.append(f"Wind {wind_mph:.0f} mph ({wind.label})")
    if rain > RiskLevel.LOW:
        reasons.append(f"Rain {rain_in_hr:.2f} in/hr ({rain.label})")
    if snow > RiskLevel.LOW:
        reasons.append(f"Snow {snow_in_hr:.1f} in/hr ({snow.label})")

    lo, hi = NO_TRAVEL_WIND_HEAVY_MPH
    if lo <= wind_mph < hi and load_lb > NO_TRAVEL_WIND_HEAVY_LOAD_LB:
        level = RiskLevel.NO_TRAVEL
        reasons.append(
            f"Load {load_lb:,.0f} lb > {NO_TRAVEL_WIND_HEAVY_LOAD_LB:,} lb in 45-54 mph wind "
            "(No Travel)"
        )
    lo, hi = SEVERE_WIND_HEAVY_MPH
    if lo <= wind_mph < hi and load_lb > SEVERE_WIND_HEAVY_LOAD_LB and level < RiskLevel.SEVERE:
        level = RiskLevel.SEVERE
        reasons.append(
            f"Load {load_lb:,.0f} lb > {SEVERE_WIND_HEAVY_LOAD_LB:,} lb in 35-44 mph wind (Severe)"
        )

    return RiskAssessment(level=level, reasons=reasons)
