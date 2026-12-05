import pytest

from planner.domain.eta import (
    HOUR,
    build_time_anchors,
    driving_seconds_at,
    elapsed_with_hos,
)
from planner.domain.geo import cumulative_miles, haversine_miles, sample_checkpoints, snap_to_grid

from .fakes import straight_route


def test_haversine_known_distance():
    # Chicago -> Denver is roughly 920 miles great-circle.
    assert haversine_miles((41.8781, -87.6298), (39.7392, -104.9903)) == pytest.approx(920, abs=10)


@pytest.mark.parametrize("interval", [10, 25, 50])
def test_checkpoints_cover_route_exactly(interval):
    points = straight_route((40.0, -100.0), (40.0, -96.0))  # ~210 miles
    total = cumulative_miles(points)[-1]
    cps = sample_checkpoints(points, interval)
    assert cps[0].mile == 0
    assert cps[-1].mile == pytest.approx(total)
    assert sum(c.miles_covered for c in cps) == pytest.approx(total)
    gaps = [b.mile - a.mile for a, b in zip(cps, cps[1:], strict=False)]
    assert all(g <= interval + 1e-9 for g in gaps)


def test_short_route_has_origin_and_destination():
    cps = sample_checkpoints([(40.0, -100.0), (40.0, -99.95)], 25)
    assert len(cps) == 2


def test_snap_to_grid():
    assert snap_to_grid(41.8781, -87.6298) == (41.9, -87.6)


def test_time_anchor_interpolation():
    anchors = build_time_anchors([(500.0, 100.0), (1500.0, 200.0)], 2000.0, 400.0)
    assert driving_seconds_at(anchors, 0) == 0
    assert driving_seconds_at(anchors, 1000) == pytest.approx(150)
    assert driving_seconds_at(anchors, 2000) == 400
    assert driving_seconds_at(anchors, 5000) == 400


def test_anchors_are_monotonic():
    anchors = build_time_anchors([(500.0, 300.0), (1000.0, 200.0)], 2000.0, 400.0)
    times = [t for _, t in anchors]
    assert times == sorted(times)


@pytest.mark.parametrize(
    ("driving_h", "elapsed_h"),
    [
        (0, 0),
        (8, 8),  # exactly 8 h: break not needed yet
        (9, 9.5),  # 30-min break after 8 h
        (11, 11.5),  # end of first shift, no reset needed at arrival
        (12, 22.5),  # 8 + 0.5 + 3 + 10 off + 1
        (22, 33),  # 8+0.5+3 | 10 off | 8+0.5+3; no reset needed after arrival
        (23, 44),  # ... then 10 off and 1 more hour
    ],
)
def test_hos_elapsed(driving_h, elapsed_h):
    assert elapsed_with_hos(driving_h * HOUR) == pytest.approx(elapsed_h * HOUR)
