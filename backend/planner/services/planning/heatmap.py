"""Hourly risk and weather for every corridor grid cell, for the map's 0-48 h heatmap."""

from __future__ import annotations

from datetime import UTC, timedelta

from ...domain.geo import snap_to_grid
from ...domain.risk import assess_conditions
from .evaluation import Forecasts, sample_for
from .inputs import PlanInput

HEATMAP_HOURS = 48


def heatmap_payload(step: float, cells: list, inp: PlanInput, series: Forecasts) -> dict:
    start = inp.departure_at.astimezone(UTC).replace(minute=0, second=0, microsecond=0)
    out = []
    for lat, lon in cells:
        levels, wind, rain, snow = [], [], [], []
        for h in range(HEATMAP_HOURS + 1):
            sample = sample_for(series, snap_to_grid(lat, lon), start + timedelta(hours=h))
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
