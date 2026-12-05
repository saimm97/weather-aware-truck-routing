from planner.domain.ranking import RiskSegment, explain, rank, summarize
from planner.domain.risk import RiskLevel as R


def route(rid, duration_h, **miles):
    levels = {
        "low": R.LOW,
        "moderate": R.MODERATE,
        "high": R.HIGH,
        "severe": R.SEVERE,
        "no_travel": R.NO_TRAVEL,
    }
    segs = [RiskSegment(m, levels[k]) for k, m in miles.items()]
    return summarize(rid, segs, duration_h * 3600)


LABELS = {k: f"Route {k}" for k in "ABC"}


def test_summary_mile_weighted_average():
    s = route("A", 1, low=50, high=50)
    assert s.avg_risk == 1.0
    assert s.max_level == R.HIGH
    assert s.distance_miles == 100


def test_unknown_miles_excluded_from_average():
    s = summarize("A", [RiskSegment(10, R.HIGH), RiskSegment(10, None)], 3600)
    assert s.avg_risk == 2.0
    assert s.unknown_miles == 10


def test_no_travel_beats_everything():
    a = route("A", 1, no_travel=1, low=99)
    b = route("B", 9, severe=90, low=10)
    assert rank([a, b])[0].route_id == "B"


def test_fewest_severe_miles_first():
    a = route("A", 1, severe=20, low=80)
    b = route("B", 5, severe=10, high=90)
    assert rank([a, b])[0].route_id == "B"


def test_then_fewest_high_miles():
    a = route("A", 1, high=30, low=70)
    b = route("B", 5, high=10, moderate=90)
    assert rank([a, b])[0].route_id == "B"


def test_then_lowest_average_risk():
    a = route("A", 1, moderate=60, low=40)
    b = route("B", 5, moderate=20, low=80)
    assert rank([a, b])[0].route_id == "B"


def test_then_shortest_time():
    a = route("A", 6, low=100)
    b = route("B", 5, low=100)
    c = route("C", 7, low=100)
    assert [s.route_id for s in rank([a, b, c])] == ["B", "A", "C"]


def test_explanation_names_deciding_criterion():
    a = route("A", 1, severe=20, low=80)
    b = route("B", 5, severe=10, high=90)
    reasons = explain(rank([a, b]), LABELS)
    assert reasons == ["Beats Route A on Severe miles: 10 mi vs 20 mi"]


def test_explanation_when_only_time_differs():
    reasons = explain(rank([route("A", 6, low=100), route("B", 5, low=100)]), LABELS)
    assert "travel time" in reasons[0] and "tied" in reasons[0]
