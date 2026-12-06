"""Open-Meteo hourly forecast client (free, no API key), with batching and caching."""

from __future__ import annotations

import logging
import math
from collections.abc import Iterable
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta

import httpx
from django.core.cache import cache

from ..exceptions import UpstreamServiceError

logger = logging.getLogger(__name__)

HOURLY_VARIABLES = (
    "wind_speed_10m",
    "wind_gusts_10m",
    "rain",
    "showers",
    "snowfall",
    "temperature_2m",
    "weather_code",
)
WINDOW_DAYS = 6  # forecast window fetched per cell, starting at 00:00 UTC on departure day
BATCH_SIZE = 100  # locations per HTTP request
MAX_WORKERS = 4
CACHE_VERSION = "v1"

Cell = tuple[float, float]


@dataclass(frozen=True)
class WeatherSample:
    wind_mph: float
    gust_mph: float | None
    rain_in_hr: float
    snow_in_hr: float
    temp_f: float | None
    weather_code: int | None

    def as_dict(self) -> dict:
        return {
            "wind_mph": round(self.wind_mph, 1),
            "gust_mph": None if self.gust_mph is None else round(self.gust_mph, 1),
            "rain_in_hr": round(self.rain_in_hr, 3),
            "snow_in_hr": round(self.snow_in_hr, 2),
            "temp_f": None if self.temp_f is None else round(self.temp_f),
            "weather_code": self.weather_code,
        }


@dataclass(frozen=True)
class HourlySeries:
    """Hourly values for one cell. times[i] is the END of the hour for precipitation sums."""

    times: list[int]
    wind_mph: list[float | None]
    gust_mph: list[float | None]
    rain_in: list[float | None]
    snow_in: list[float | None]
    temp_f: list[float | None]
    weather_code: list[float | None]

    def _index(self, ts: float) -> int | None:
        if not self.times:
            return None
        i = round((ts - self.times[0]) / 3600)
        return i if 0 <= i < len(self.times) else None

    def at(self, when: datetime) -> WeatherSample | None:
        """Weather the truck meets at `when`.

        Wind is instantaneous, so we use the nearest hour. Rain and snow are sums over the
        preceding hour, so we use the hour bucket that contains `when` (the one ending at the
        next full hour).
        """
        ts = when.timestamp()
        return self._sample(self._index(ts), self._index(math.ceil(ts / 3600) * 3600))

    def hourly(self, start: datetime, count: int) -> list[WeatherSample | None]:
        """Same as [at(start + h hours) for h in range(count)], in one pass.

        On a whole hour the nearest hour and the precipitation bucket are the same index, so
        the heatmap (49 hours x ~140 cells per plan) can walk the arrays directly.
        """
        ts = start.timestamp()
        first = self._index(ts)
        if first is None or ts % 3600:
            return [self.at(start + timedelta(hours=h)) for h in range(count)]
        return [
            self._sample(i, i) if i < len(self.times) else None for i in range(first, first + count)
        ]

    def _sample(self, nearest: int | None, bucket: int | None) -> WeatherSample | None:
        if nearest is None or bucket is None:
            return None
        wind = self.wind_mph[nearest]
        rain = self.rain_in[bucket]
        snow = self.snow_in[bucket]
        if wind is None or rain is None or snow is None:
            return None
        code = self.weather_code[nearest]
        return WeatherSample(
            wind_mph=wind,
            gust_mph=self.gust_mph[nearest],
            rain_in_hr=rain,
            snow_in_hr=snow,
            temp_f=self.temp_f[nearest],
            weather_code=None if code is None else int(code),
        )


def window_start_for(departure: datetime) -> datetime:
    return departure.astimezone(UTC).replace(hour=0, minute=0, second=0, microsecond=0)


def _to_inches(values: list, unit: str) -> list[float | None]:
    factor = {"mm": 1 / 25.4, "cm": 1 / 2.54}.get(unit.strip().lower(), 1.0)
    return [None if v is None else v * factor for v in values]


def _sum(a: list[float | None], b: list[float | None]) -> list[float | None]:
    return [
        None if x is None and y is None else (x or 0.0) + (y or 0.0)
        for x, y in zip(a, b, strict=True)
    ]


def parse_location(payload: dict) -> HourlySeries:
    hourly = payload["hourly"]
    units = payload.get("hourly_units", {})
    rain = _to_inches(hourly["rain"], units.get("rain", "inch"))
    showers = _to_inches(hourly["showers"], units.get("showers", "inch"))
    return HourlySeries(
        times=[int(t) for t in hourly["time"]],
        wind_mph=hourly["wind_speed_10m"],
        gust_mph=hourly["wind_gusts_10m"],
        rain_in=_sum(rain, showers),
        snow_in=_to_inches(hourly["snowfall"], units.get("snowfall", "inch")),
        temp_f=hourly["temperature_2m"],
        weather_code=hourly["weather_code"],
    )


class OpenMeteoClient:
    def __init__(
        self,
        base_url: str,
        cache_seconds: int = 1800,
        timeout: float = 20.0,
        http: httpx.Client | None = None,
    ) -> None:
        self.base_url = base_url.rstrip("/")
        self.cache_seconds = cache_seconds
        self.http = http or httpx.Client(timeout=timeout, transport=httpx.HTTPTransport(retries=2))

    @staticmethod
    def _cache_key(cell: Cell, start: datetime) -> str:
        return f"om:{CACHE_VERSION}:{cell[0]:.4f}:{cell[1]:.4f}:{start:%Y%m%d}"

    def fetch(self, cells: Iterable[Cell], window_start: datetime) -> dict[Cell, HourlySeries]:
        unique = sorted(set(cells))
        result: dict[Cell, HourlySeries] = {}
        keys = {cell: self._cache_key(cell, window_start) for cell in unique}
        cached = cache.get_many(list(keys.values()))
        missing = []
        for cell in unique:
            hit = cached.get(keys[cell])
            if hit is not None:
                result[cell] = hit
            else:
                missing.append(cell)
        logger.info(
            "weather cells=%d cached=%d to_fetch=%d", len(unique), len(result), len(missing)
        )

        batches = [missing[i : i + BATCH_SIZE] for i in range(0, len(missing), BATCH_SIZE)]
        if batches:
            with ThreadPoolExecutor(max_workers=min(MAX_WORKERS, len(batches))) as pool:
                for fetched in pool.map(lambda b: self._fetch_batch(b, window_start), batches):
                    result.update(fetched)
                    cache.set_many(
                        {keys[cell]: series for cell, series in fetched.items()},
                        self.cache_seconds,
                    )
        return result

    def _fetch_batch(self, cells: list[Cell], window_start: datetime) -> dict[Cell, HourlySeries]:
        end = window_start + timedelta(days=WINDOW_DAYS)
        params = {
            "latitude": ",".join(f"{lat:.4f}" for lat, _ in cells),
            "longitude": ",".join(f"{lon:.4f}" for _, lon in cells),
            "hourly": ",".join(HOURLY_VARIABLES),
            "wind_speed_unit": "mph",
            "precipitation_unit": "inch",
            "temperature_unit": "fahrenheit",
            "timeformat": "unixtime",
            "timezone": "GMT",
            "start_hour": window_start.strftime("%Y-%m-%dT%H:%M"),
            "end_hour": end.strftime("%Y-%m-%dT%H:%M"),
        }
        try:
            response = self.http.get(f"{self.base_url}/v1/forecast", params=params)
        except httpx.HTTPError as exc:
            logger.warning("Open-Meteo request failed: %s", exc)
            raise UpstreamServiceError("The weather service is unreachable. Please retry.") from exc
        if response.status_code == 429:
            raise UpstreamServiceError(
                "The free weather service rate limit was reached. Please wait a minute and retry."
            )
        if response.status_code != 200:
            logger.warning("Open-Meteo %s: %s", response.status_code, response.text[:300])
            raise UpstreamServiceError("The weather service returned an error. Please retry.")
        payload = response.json()
        locations = payload if isinstance(payload, list) else [payload]
        if len(locations) != len(cells):
            raise UpstreamServiceError("The weather service returned an unexpected response.")
        return {cell: parse_location(loc) for cell, loc in zip(cells, locations, strict=True)}
