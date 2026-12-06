import math
import time

from planner.domain.heatmap import corridor_grid, share_route_cells

from .fakes import straight_route


def test_grid_respects_cell_budget_and_stays_near_route():
    route = straight_route((41.88, -87.63), (39.74, -104.99))
    step, cells = corridor_grid([route], max_cells=140)
    assert 0 < len(cells) <= 140
    assert step >= 0.2
    for lat, lon in cells:
        assert 38.5 < lat < 43.2 and -106 < lon < -86.5


def test_grid_handles_no_routes():
    assert corridor_grid([])[1] == []


def test_grid_is_fast_for_long_overlapping_routes():
    # Real alternatives share most of their road. Before simplifying each line first, a union
    # of three such 5,000-point routes took about 40 s and 5 GB of memory.
    n = 5000
    base = [(41.88 - 2.14 * i / n + 1e-4 * (i % 3), -87.63 - 17.36 * i / n) for i in range(n)]
    detour = [
        (lat + 0.3 * math.sin(math.pi * (i - 2000) / 1000), lon) if 2000 <= i < 3000 else (lat, lon)
        for i, (lat, lon) in enumerate(base)
    ]
    started = time.perf_counter()
    _, cells = corridor_grid([base, detour, list(base)])
    assert time.perf_counter() - started < 2
    assert 0 < len(cells) <= 140


def test_squares_on_a_route_reuse_the_nearest_route_cell():
    grid = [(40.0, -100.0), (40.4, -100.0), (40.8, -100.0)]
    route_cells = {(40.1, -100.1), (40.0, -99.9), (40.9, -100.0), (41.3, -100.0)}
    sources = share_route_cells(0.4, grid, route_cells)
    assert sources[(40.0, -100.0)] in {(40.1, -100.1), (40.0, -99.9)}
    assert sources[(40.0, -100.0)] == (40.0, -99.9)  # nearest the centre wins
    assert sources[(40.4, -100.0)] == (40.4, -100.0)  # no route here: keeps its own point
    assert sources[(40.8, -100.0)] == (40.9, -100.0)
