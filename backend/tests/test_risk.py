from itertools import product

import pytest

from planner.domain.risk import (
    RiskLevel,
    assess_conditions,
    classify_rain,
    classify_snow,
    classify_wind,
    risk_level,
)

L, M, H, S, N = (
    RiskLevel.LOW,
    RiskLevel.MODERATE,
    RiskLevel.HIGH,
    RiskLevel.SEVERE,
    RiskLevel.NO_TRAVEL,
)


@pytest.mark.parametrize(
    ("mph", "level"),
    [
        (0, L),
        (24.9, L),
        (25, M),
        (34.9, M),
        (35, H),
        (44.9, H),
        (45, S),
        (54.9, S),
        (55, N),
        (80, N),
    ],
)
def test_wind_bands(mph, level):
    assert classify_wind(mph) == level


@pytest.mark.parametrize(
    ("inches", "level"),
    [
        (0, L),
        (0.099, L),
        (0.10, M),
        (0.249, M),
        (0.25, H),
        (0.499, H),
        (0.50, S),
        (1.00, S),
        (1.001, N),
    ],
)
def test_rain_bands(inches, level):
    assert classify_rain(inches) == level


@pytest.mark.parametrize(
    ("inches", "level"),
    [(0, L), (0.49, L), (0.5, M), (0.99, M), (1.0, H), (1.99, H), (2.0, S), (3.0, S), (3.01, N)],
)
def test_snow_bands(inches, level):
    assert classify_snow(inches) == level


def test_overall_level_is_worst_condition():
    result = assess_conditions(wind_mph=10, rain_in_hr=0.3, snow_in_hr=0.6, load_lb=10_000)
    assert result.level == H
    assert any("Rain" in r for r in result.reasons)


@pytest.mark.parametrize(
    ("wind", "load", "level"),
    [
        (55, 0, N),  # >= 55 mph: No Travel for any load
        (45, 30_000, S),  # 45-54 mph at exactly 30,000 lb is not "> 30,000"
        (45, 30_001, N),  # 45-54 mph + > 30,000 lb -> No Travel
        (54.9, 45_000, N),
        (35, 40_000, H),  # 35-44 mph at exactly 40,000 lb stays High
        (35, 40_001, S),  # 35-44 mph + > 40,000 lb -> Severe
        (44.9, 79_000, S),
        (34.9, 79_000, M),  # below 35 mph the load rules do not apply
    ],
)
def test_load_rules(wind, load, level):
    assert assess_conditions(wind, 0, 0, load).level == level


def test_load_rule_never_lowers_a_worse_condition():
    # Heavy rain is No Travel already; the 35-44 mph Severe rule must not downgrade it.
    assert assess_conditions(40, 1.5, 0, 50_000).level == N


def test_risk_level_matches_assess_conditions_everywhere():
    """The fast level-only path must agree with the full assessment, band edges included."""
    winds = [0, 24.9, 25, 34.9, 35, 40, 44.9, 45, 50, 54.9, 55, 70]
    rains = [0, 0.1, 0.25, 0.5, 0.99, 1.0, 1.01]
    snows = [0, 0.5, 1.0, 2.0, 3.0, 3.1]
    loads = [0, 30_000, 30_001, 40_000, 40_001, 80_000]
    for wind, rain, snow, load in product(winds, rains, snows, loads):
        assert risk_level(wind, rain, snow, load) == assess_conditions(wind, rain, snow, load).level
