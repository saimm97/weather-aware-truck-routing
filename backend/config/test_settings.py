"""Settings for pytest: safe defaults so tests never need a real .env or real keys."""

import os

os.environ["DJANGO_DEBUG"] = "true"
os.environ["TOMTOM_API_KEY"] = "test-key"
os.environ["PLAN_RATE_LIMIT"] = "1000/min"
os.environ["GEOCODE_RATE_LIMIT"] = "1000/min"

from .settings import *  # noqa: E402,F403
