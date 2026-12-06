"""Open-Meteo hourly forecast client (free, no API key), with batching and caching.

The free tier allows 600 calls a minute, 5,000 an hour and 10,000 a day, and it counts every
location in a request as one call, per outgoing IP. On a shared host that quota can run out for
the day. So we fetch each grid cell once and keep it for an hour, retry briefly on the minute
limit, then ask a backup source (MET Norway, see metno.py) for the cells Open-Meteo refused, and
only then fall back to an older copy (marked stale) rather than fail the whole plan.
"""

from __future__ import annotations

import logging
import math
import time
from collections.abc import Iterable
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass, replace
from datetime import UTC, datetime, timedelta
from typing import Protocol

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
CACHE_VERSION = "v2"
STALE_SECONDS = 6 * 3600  # how long an old forecast may still stand in when the API refuses
RETRY_DELAYS_S = (2.0, 5.0)  # waits before retrying a 429, kept short for the browser timeout
COOLDOWN_KEY = f"om:{CACHE_VERSION}:cooldown"
COOLDOWN_S = {"minute": 60, "other": 600}  # skip Open-Meteo for this long after a final 429
SOURCE = "Open-Meteo"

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
    stale: bool = False  # served from an older fetch because no source answered this time
    source: str = SOURCE  # which provider the numbers came from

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


class BackupSource(Protocol):
    def fetch(self, cells: list[Cell], window_start: datetime) -> dict[Cell, HourlySeries]: ...


class OpenMeteoClient:
    """Open-Meteo first, then the backup source, then stale cache. use_primary=False skips
    Open-Meteo (WEATHER_PROVIDER=met-norway) so the backup can be tried on its own."""

    def __init__(
        self,
        base_url: str,
        cache_seconds: int = 3600,
        timeout: float = 20.0,
        http: httpx.Client | None = None,
        retry_delays: tuple[float, ...] = RETRY_DELAYS_S,
        backup: BackupSource | None = None,
        use_primary: bool = True,
    ) -> None:
        self.base_url = base_url.rstrip("/")
        self.cache_seconds = cache_seconds
        self.retry_delays = retry_delays
        self.backup = backup
        self.use_primary = use_primary
        self.http = http or httpx.Client(timeout=timeout, transport=httpx.HTTPTransport(retries=2))

    @staticmethod
    def _cache_key(cell: Cell, start: datetime) -> str:
        return f"om:{CACHE_VERSION}:{cell[0]:.4f}:{cell[1]:.4f}:{start:%Y%m%d}"

    def fetch(self, cells: Iterable[Cell], window_start: datetime) -> dict[Cell, HourlySeries]:
        """Forecasts for every cell. Cache entries are (fetched_at, series), from either source:
        fresh for cache_seconds, then kept up to STALE_SECONDS for when no source answers."""
        unique = sorted(set(cells))
        keys = {cell: self._cache_key(cell, window_start) for cell in unique}
        cached = cache.get_many(list(keys.values()))
        now = time.time()
        result: dict[Cell, HourlySeries] = {}
        old: dict[Cell, HourlySeries] = {}
        for cell in unique:
            entry = cached.get(keys[cell])
            if entry is None:
                continue
            fetched_at, series = entry
            if now - fetched_at < self.cache_seconds:
                result[cell] = series
            else:
                old[cell] = series
        missing = [cell for cell in unique if cell not in result]
        logger.info(
            "weather cells=%d cached=%d to_fetch=%d", len(unique), len(result), len(missing)
        )
        if not missing:
            return result

        def keep(fetched: dict[Cell, HourlySeries]) -> None:
            result.update(fetched)
            fetched_at = time.time()
            cache.set_many(
                {keys[cell]: (fetched_at, series) for cell, series in fetched.items()},
                STALE_SECONDS,
            )

        error: UpstreamServiceError | None = None
        if self._primary_available():
            error = self._fetch_primary(missing, window_start, keep)
        else:
            error = UpstreamServiceError("Open-Meteo is skipped for now.")
        refused = [cell for cell in missing if cell not in result]
        if refused and self.backup is not None:
            try:
                keep(self.backup.fetch(refused, window_start))
                logger.warning("weather: %d cells came from the backup source", len(refused))
            except UpstreamServiceError as exc:
                error = exc
        for cell in refused:
            if cell not in result and cell in old:
                result[cell] = replace(old[cell], stale=True)
        if len(result) < len(unique):
            raise error or UpstreamServiceError("The weather service returned no data.")
        return result

    def _primary_available(self) -> bool:
        # With no backup there is nothing better to do than try Open-Meteo anyway.
        return self.use_primary and (self.backup is None or not cache.get(COOLDOWN_KEY))

    def _fetch_primary(
        self, cells: list[Cell], window_start: datetime, keep
    ) -> UpstreamServiceError | None:
        batches = [cells[i : i + BATCH_SIZE] for i in range(0, len(cells), BATCH_SIZE)]
        error = None
        with ThreadPoolExecutor(max_workers=min(MAX_WORKERS, len(batches))) as pool:
            results = pool.map(lambda b: self._fetch_or_error(b, window_start), batches)
            for fetched in results:
                if isinstance(fetched, UpstreamServiceError):
                    error = fetched
                else:
                    keep(fetched)
        return error

    def _fetch_or_error(
        self, cells: list[Cell], window_start: datetime
    ) -> dict[Cell, HourlySeries] | UpstreamServiceError:
        try:
            return self._fetch_batch(cells, window_start)
        except UpstreamServiceError as exc:
            return exc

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
        for delay in (*self.retry_delays, None):
            try:
                response = self.http.get(f"{self.base_url}/v1/forecast", params=params)
            except httpx.HTTPError as exc:
                logger.warning("Open-Meteo request failed: %s", exc)
                raise UpstreamServiceError(
                    "The weather service is unreachable. Please retry."
                ) from exc
            if response.status_code != 429:
                break
            minute_limit = "minutely" in response.text.lower()
            if delay is None or not minute_limit:  # hourly/daily limits will not clear in seconds
                cache.set(COOLDOWN_KEY, True, COOLDOWN_S["minute" if minute_limit else "other"])
                break
            logger.info("Open-Meteo 429 (%s); retrying in %.0f s", response.text[:120], delay)
            time.sleep(delay)
        if response.status_code == 429:
            raise UpstreamServiceError(
                "The free weather service is busy right now. Please wait a minute and retry."
            )
        if response.status_code != 200:
            logger.warning("Open-Meteo %s: %s", response.status_code, response.text[:300])
            raise UpstreamServiceError("The weather service returned an error. Please retry.")
        payload = response.json()
        locations = payload if isinstance(payload, list) else [payload]
        if len(locations) != len(cells):
            raise UpstreamServiceError("The weather service returned an unexpected response.")
        return {cell: parse_location(loc) for cell, loc in zip(cells, locations, strict=True)}
