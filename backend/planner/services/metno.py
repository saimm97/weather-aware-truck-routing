"""MET Norway Locationforecast client: the backup weather source when Open-Meteo refuses.

Keyless and global (ECMWF outside the Nordics). One request per point: hourly steps for about
2.5 days, then 6-hour steps up to about 10 days. Terms: identify the app in the User-Agent,
stay under 20 requests a second, max 4 decimals, credit "MET Norway" (CC BY 4.0).
https://api.met.no/doc/TermsOfService
"""

from __future__ import annotations

import logging
from bisect import bisect_right
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime

import httpx

from ..exceptions import UpstreamServiceError
from .weather import WINDOW_DAYS, Cell, HourlySeries

logger = logging.getLogger(__name__)

SOURCE = "MET Norway"
MAX_WORKERS = 6  # about 20 requests a second at ~300 ms each, MET's stated ceiling
MS_TO_MPH = 2.23694
MM_TO_IN = 1 / 25.4
SNOW_PER_MM_WATER_CM = 0.7  # same snow-to-liquid ratio Open-Meteo uses for its snowfall


class MetNorwayClient:
    def __init__(
        self,
        base_url: str = "https://api.met.no",
        user_agent: str = "weather-aware-truck-routing/1.0",
        timeout: float = 20.0,
        http: httpx.Client | None = None,
    ) -> None:
        self.base_url = base_url.rstrip("/")
        self.http = http or httpx.Client(
            timeout=timeout,
            headers={"User-Agent": user_agent},
            transport=httpx.HTTPTransport(retries=2),
        )

    def fetch(self, cells: list[Cell], window_start: datetime) -> dict[Cell, HourlySeries]:
        """Forecasts for every cell; raises if any point fails, like the Open-Meteo client."""
        if not cells:
            return {}
        with ThreadPoolExecutor(max_workers=min(MAX_WORKERS, len(cells))) as pool:
            series = list(pool.map(lambda c: self._fetch_cell(c, window_start), cells))
        return dict(zip(cells, series, strict=True))

    def _fetch_cell(self, cell: Cell, window_start: datetime) -> HourlySeries:
        params = {"lat": f"{cell[0]:.4f}", "lon": f"{cell[1]:.4f}"}
        try:
            response = self.http.get(
                f"{self.base_url}/weatherapi/locationforecast/2.0/compact", params=params
            )
        except httpx.HTTPError as exc:
            logger.warning("MET Norway request failed: %s", exc)
            raise UpstreamServiceError(
                "The weather services are unreachable. Please retry."
            ) from exc
        if response.status_code != 200:
            logger.warning("MET Norway %s: %s", response.status_code, response.text[:200])
            raise UpstreamServiceError(
                "The free weather services are busy right now. Please wait a minute and retry."
            )
        return parse_forecast(response.json(), window_start)


def parse_forecast(payload: dict, window_start: datetime) -> HourlySeries:
    """Map MET's steps onto the hourly grid Open-Meteo uses (window_start, 6 days).

    Open-Meteo puts the precipitation of the hour BEFORE each timestamp on that timestamp;
    MET gives the amount for the hours AFTER a step (next_1_hours / next_6_hours). Six-hour
    amounts are spread evenly. Wind and gusts are interpolated between steps. Hours MET does not
    cover (in the past, or beyond its range) stay None, so they count as unknown miles.
    """
    steps = []
    for item in payload["properties"]["timeseries"]:
        when = int(datetime.fromisoformat(item["time"].replace("Z", "+00:00")).timestamp())
        steps.append((when, item["data"]["instant"]["details"], item["data"]))

    start = int(window_start.timestamp())
    times = [start + h * 3600 for h in range(WINDOW_DAYS * 24 + 1)]
    step_times = [s[0] for s in steps]
    wind, gust, temp, rain, snow = [], [], [], [], []
    for t in times:
        wind.append(_interpolate(steps, step_times, t, "wind_speed", MS_TO_MPH))
        gust.append(_interpolate(steps, step_times, t, "wind_speed_of_gust", MS_TO_MPH))
        temp_c = _interpolate(steps, step_times, t, "air_temperature", 1.0)
        temp.append(None if temp_c is None else temp_c * 9 / 5 + 32)
        r, s = _precip_ending_at(steps, step_times, t, temp_c)
        rain.append(r)
        snow.append(s)
    n = len(times)
    return HourlySeries(
        times=times,
        wind_mph=wind,
        gust_mph=gust,
        rain_in=rain,
        snow_in=snow,
        temp_f=temp,
        weather_code=[None] * n,
        source=SOURCE,
    )


def _interpolate(steps, step_times, t: int, key: str, factor: float) -> float | None:
    i = bisect_right(step_times, t) - 1
    if i < 0 or key not in steps[i][1]:
        return None
    t0, v0 = step_times[i], steps[i][1][key] * factor
    if t0 == t:
        return v0
    if i + 1 >= len(steps) or key not in steps[i + 1][1]:
        return None
    t1, v1 = step_times[i + 1], steps[i + 1][1][key] * factor
    return v0 + (v1 - v0) * (t - t0) / (t1 - t0)


def _precip_ending_at(steps, step_times, t: int, temp_c: float | None):
    """(rain, snow) in inches for the hour that ends at t, from the nearest block covering it.

    Near the switch from hourly to 6-hour steps, the latest step's next_1_hours may end before
    the hour, while an earlier step's next_6_hours still covers it, so look back a few steps.
    """
    hour_start = t - 3600
    i = bisect_right(step_times, hour_start) - 1
    for when, _, data in reversed(steps[max(0, i - 5) : i + 1]):
        for hours in (1, 6):
            block = data.get(f"next_{hours}_hours")
            if block is None or not when <= hour_start < when + hours * 3600:
                continue
            mm = block.get("details", {}).get("precipitation_amount")
            if mm is None:
                continue
            return _split(mm / hours, block.get("summary", {}).get("symbol_code", ""), temp_c)
    return None, None


def _split(mm: float, symbol: str, temp_c: float | None) -> tuple[float, float]:
    """Rain and snow inches from liquid mm, using MET's weather symbol for the phase."""
    snow_share = 1.0 if "snow" in symbol else 0.5 if "sleet" in symbol else 0.0
    if not symbol and temp_c is not None and temp_c <= 0:
        snow_share = 1.0
    rain_in = mm * (1 - snow_share) * MM_TO_IN
    snow_in = mm * snow_share * SNOW_PER_MM_WATER_CM / 2.54
    return rain_in, snow_in
