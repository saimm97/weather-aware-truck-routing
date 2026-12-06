"""Build provider clients once per process from settings (tests patch these functions)."""

from functools import lru_cache

from django.conf import settings

from ..exceptions import ServiceNotConfigured
from .metno import MetNorwayClient
from .tomtom import TomTomClient
from .weather import OpenMeteoClient


@lru_cache(maxsize=1)
def get_tomtom_client() -> TomTomClient:
    if not settings.TOMTOM_API_KEY:
        raise ServiceNotConfigured()
    return TomTomClient(
        api_key=settings.TOMTOM_API_KEY,
        base_url=settings.TOMTOM_BASE_URL,
        timeout=settings.HTTP_TIMEOUT_SECONDS,
    )


@lru_cache(maxsize=1)
def get_weather_client() -> OpenMeteoClient:
    provider = settings.WEATHER_PROVIDER
    backup = None
    if provider != "open-meteo":
        backup = MetNorwayClient(
            base_url=settings.MET_NORWAY_BASE_URL,
            user_agent=settings.MET_NORWAY_USER_AGENT,
            timeout=settings.HTTP_TIMEOUT_SECONDS,
        )
    return OpenMeteoClient(
        base_url=settings.OPEN_METEO_BASE_URL,
        cache_seconds=settings.WEATHER_CACHE_SECONDS,
        timeout=settings.HTTP_TIMEOUT_SECONDS,
        backup=backup,
        use_primary=provider != "met-norway",
    )
