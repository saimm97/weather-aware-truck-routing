"""What the planner needs from a request, and the truck constants derived from it."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime

from ...domain.geo import LatLon

TRACTOR_TRAILER_TARE_LB = 33_000
KG_PER_LB = 0.45359237


@dataclass(frozen=True)
class PlanInput:
    origin: LatLon
    origin_label: str
    destination: LatLon
    destination_label: str
    departure_at: datetime  # timezone-aware
    load_weight_lb: int
    interval_miles: int
    hos_enabled: bool = False

    @property
    def gross_weight_lb(self) -> int:
        """Load plus an empty tractor-trailer: the weight the router needs for truck rules."""
        return self.load_weight_lb + TRACTOR_TRAILER_TARE_LB

    @property
    def gross_weight_kg(self) -> int:
        return round(self.gross_weight_lb * KG_PER_LB)
