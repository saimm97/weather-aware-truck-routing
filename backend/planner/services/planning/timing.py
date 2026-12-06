"""Place checkpoints along a provider route and work out when the truck reaches each one."""

from __future__ import annotations

from dataclasses import dataclass, replace

from ...domain.eta import build_time_anchors, driving_seconds_at, elapsed_with_hos
from ...domain.geo import METERS_PER_MILE, Checkpoint, sample_checkpoints, snap_to_grid
from ..tomtom import RawRoute
from .inputs import PlanInput

Cell = tuple[float, float]


@dataclass
class TimedCheckpoint:
    checkpoint: Checkpoint
    cell: Cell  # weather grid cell the checkpoint falls in
    elapsed_s: float  # wall-clock seconds from departure (includes HOS stops if enabled)


@dataclass
class TimedRoute:
    route_id: str
    raw: RawRoute
    checkpoints: list[TimedCheckpoint]
    trip_elapsed_s: float


def time_route(route_id: str, raw: RawRoute, inp: PlanInput) -> TimedRoute:
    anchors = build_time_anchors(raw.time_anchors, raw.length_m, raw.travel_time_s)
    checkpoints = sample_checkpoints(raw.points, inp.interval_miles)
    # Geometry miles differ slightly from the provider's official length; rescale so the
    # checkpoint miles add up to the distance we display and match the time anchors.
    scale = (raw.length_m / METERS_PER_MILE) / (checkpoints[-1].mile or 1.0)
    timed = []
    for cp in checkpoints:
        cp = replace(cp, mile=cp.mile * scale, miles_covered=cp.miles_covered * scale)
        driving_s = driving_seconds_at(anchors, cp.mile * METERS_PER_MILE)
        elapsed = elapsed_with_hos(driving_s) if inp.hos_enabled else driving_s
        timed.append(TimedCheckpoint(cp, snap_to_grid(cp.lat, cp.lon), elapsed))
    trip = elapsed_with_hos(raw.travel_time_s) if inp.hos_enabled else raw.travel_time_s
    return TimedRoute(route_id, raw, timed, trip)
