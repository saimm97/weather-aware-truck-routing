import pytest
from django.core.cache import cache

from planner.services import clients


@pytest.fixture(autouse=True)
def _isolated_state():
    cache.clear()
    clients.get_tomtom_client.cache_clear()
    clients.get_weather_client.cache_clear()
    yield
    cache.clear()
