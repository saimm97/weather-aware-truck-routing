"""build_plan(): the one entry point that ties routing, weather, risk and ranking together."""

from __future__ import annotations

from datetime import UTC, datetime

from ...domain.heatmap import corridor_grid, share_route_cells
from ...domain.ranking import rank
from ...exceptions import NoRouteFound
from ..tomtom import TomTomClient
from ..weather import OpenMeteoClient, window_start_for
from .advisor import departure_advisor
from .evaluation import evaluate
from .heatmap import heatmap_payload
from .inputs import PlanInput
from .payloads import notices, recommendation, route_payload, weather_sources
from .timing import time_route

ROUTE_IDS = ("A", "B", "C")


def build_plan(inp: PlanInput, routing: TomTomClient, weather: OpenMeteoClient) -> dict:
    raw_routes = routing.truck_routes(
        inp.origin, inp.destination, inp.departure_at, inp.gross_weight_kg
    )
    if not raw_routes:
        raise NoRouteFound()
    routes = [
        time_route(route_id, raw, inp) for route_id, raw in zip(ROUTE_IDS, raw_routes, strict=False)
    ]

    # One weather fetch covers every checkpoint and every heatmap square. Squares that a route
    # crosses reuse a checkpoint's forecast, because Open-Meteo counts each location as a call.
    grid_step, grid_cells = corridor_grid([r.raw.points for r in routes])
    route_cells = {cp.cell for r in routes for cp in r.checkpoints}
    heat_sources = share_route_cells(grid_step, grid_cells, route_cells)
    cells = route_cells | set(heat_sources.values())
    series = weather.fetch(cells, window_start_for(inp.departure_at))

    route_payloads, summaries = [], []
    for route in routes:
        checkpoints, summary = evaluate(route, inp, series)
        route_payloads.append(route_payload(route, inp, checkpoints, summary))
        summaries.append(summary)

    labels = {r.route_id: f"Route {r.route_id}" for r in routes}
    ranked = rank(summaries)
    order = {s.route_id: i + 1 for i, s in enumerate(ranked)}
    best = ranked[0]
    for payload in route_payloads:
        payload["rank"] = order[payload["id"]]
        payload["recommended"] = payload["id"] == best.route_id

    return {
        "routes": route_payloads,
        "recommendation": recommendation(best, ranked, labels),
        "heatmap": heatmap_payload(grid_step, heat_sources, inp, series),
        "departure_advisor": departure_advisor(routes, inp, series, labels),
        "notices": notices(len(routes), len(ROUTE_IDS), summaries, series),
        "meta": {
            "departure_at": inp.departure_at.isoformat(),
            "load_weight_lb": inp.load_weight_lb,
            "interval_miles": inp.interval_miles,
            "hos_enabled": inp.hos_enabled,
            "gross_weight_lb_sent_to_router": inp.gross_weight_lb,
            "providers": {"routing": "TomTom", "weather": weather_sources(series)},
            "generated_at": datetime.now(UTC).isoformat(),
        },
    }
