from planner.domain.heatmap import corridor_grid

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
