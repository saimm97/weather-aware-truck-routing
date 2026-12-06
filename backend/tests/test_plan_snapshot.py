"""Characterization test: pins the full /api/plan/ payload for one fixed trip.

Refactors of the planning code must leave this JSON byte-for-byte unchanged. After an
intended change to the response, regenerate it with:

    UPDATE_SNAPSHOTS=1 pytest tests/test_plan_snapshot.py
"""

import json
import math
import os
import re
from datetime import UTC, datetime
from pathlib import Path

import httpx
import respx

from planner.services.planning import PlanInput, build_plan
from planner.services.tomtom import TomTomClient
from planner.services.weather import OpenMeteoClient

from .fakes import open_meteo_responder, straight_route, tomtom_route_json

SNAPSHOT = Path(__file__).parent / "snapshots" / "plan_chicago_milwaukee.json"
ORIGIN, DEST = (41.8781, -87.6298), (43.0389, -87.9065)
TT, OM = "https://tomtom.test", "https://weather.test"


def varied_weather(lat, lon, t):
    """Smooth but varied weather, so every risk level and load rule shows up somewhere."""
    hour = (t / 3600) % 48
    wind = 20 + 30 * max(0.0, math.sin(lat * 3 + hour / 5))
    rain = 0.8 * max(0.0, math.sin(lon * 4 - hour / 4))
    snow = 3.5 * max(0.0, math.cos(lat * 5 + hour / 6))
    return {"wind": round(wind, 1), "rain": round(rain, 3), "snow": round(snow, 2)}


def build_snapshot_plan() -> dict:
    with respx.mock() as mock:
        # 10 mph keeps the trip over 8 h of driving, so the HOS break is part of the snapshot.
        routes = [
            tomtom_route_json(straight_route(ORIGIN, DEST, bend=b), mph=10) for b in (0.3, 0, -0.2)
        ]
        mock.get(url__startswith=f"{TT}/routing/").mock(
            return_value=httpx.Response(200, json={"routes": routes})
        )
        mock.get(f"{OM}/v1/forecast").mock(side_effect=open_meteo_responder(varied_weather))
        plan = build_plan(
            PlanInput(
                origin=ORIGIN,
                origin_label="Chicago, IL",
                destination=DEST,
                destination_label="Milwaukee, WI",
                departure_at=datetime(2026, 12, 10, 12, 30, tzinfo=UTC),
                load_weight_lb=42_000,
                interval_miles=10,
                hos_enabled=True,
            ),
            TomTomClient("k", TT),
            OpenMeteoClient(OM),
        )
    plan["meta"].pop("generated_at")  # wall clock, changes every run
    return plan


def _dump(plan: dict) -> str:
    """Indented JSON, with lists of plain values kept on one line so diffs stay readable."""
    text = json.dumps(plan, indent=1, sort_keys=True)
    flat_list = re.compile(r"\[\s+([^\[\]{}]*?)\s+\]")
    return flat_list.sub(lambda m: "[" + " ".join(m.group(1).split()) + "]", text)


def test_plan_payload_matches_snapshot():
    plan = json.loads(json.dumps(build_snapshot_plan()))  # same types as the HTTP response
    if os.getenv("UPDATE_SNAPSHOTS"):
        SNAPSHOT.write_text(_dump(plan) + "\n")
    expected = json.loads(SNAPSHOT.read_text())
    assert plan == expected
