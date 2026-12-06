"""Hourly risk and weather for every corridor grid cell, for the map's 0-48 h heatmap."""

from __future__ import annotations

from datetime import UTC

from ...domain.geo import LatLon
from ...domain.risk import risk_level
from .evaluation import Forecasts
from .inputs import PlanInput

HEATMAP_HOURS = 48


def heatmap_payload(
    step: float, sources: dict[LatLon, LatLon], inp: PlanInput, series: Forecasts
) -> dict:
    """sources maps each square's centre to the weather cell that colours it."""
    start = inp.departure_at.astimezone(UTC).replace(minute=0, second=0, microsecond=0)
    hours = HEATMAP_HOURS + 1  # hour 0 (departure) to hour 48 inclusive
    out = []
    for (lat, lon), source in sources.items():
        forecast = series.get(source)
        samples = forecast.hourly(start, hours) if forecast else [None] * hours
        levels, wind, rain, snow = [], [], [], []
        for sample in samples:
            if sample is None:
                levels.append(None)
                wind.append(None)
                rain.append(None)
                snow.append(None)
                continue
            level = risk_level(
                sample.wind_mph, sample.rain_in_hr, sample.snow_in_hr, inp.load_weight_lb
            )
            levels.append(int(level))
            wind.append(round(sample.wind_mph, 1))
            rain.append(round(sample.rain_in_hr, 3))
            snow.append(round(sample.snow_in_hr, 2))
        out.append(
            {"lat": lat, "lon": lon, "level": levels, "wind": wind, "rain": rain, "snow": snow}
        )
    return {"start": start.isoformat(), "hours": HEATMAP_HOURS, "cell_deg": step, "cells": out}
