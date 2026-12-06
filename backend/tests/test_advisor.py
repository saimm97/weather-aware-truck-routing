from planner.services.planning.advisor import advisor_message


def option(no_travel=0.0, severe=0.0, high=0.0, avg=1.0):
    return {
        "no_travel_miles": no_travel,
        "severe_miles": severe,
        "high_miles": high,
        "avg_risk": avg,
    }


def test_names_every_cut_in_ranking_order():
    msg = advisor_message(6, "Route B", option(20, 41, 10), option(0, 28, 10))
    assert msg == (
        "Leaving 6 h later on Route B cuts No Travel miles from 20 to 0 "
        "and Severe miles from 41 to 28."
    )


def test_states_a_rise_instead_of_calling_it_a_cut():
    msg = advisor_message(10, "Route C", option(9, 35, 0), option(0, 45, 20))
    assert msg == (
        "Leaving 10 h later on Route C cuts No Travel miles from 9 to 0. "
        "Severe miles rise from 35 to 45 and High miles rise from 0 to 20."
    )


def test_falls_back_to_average_risk_when_miles_do_not_change():
    msg = advisor_message(4, "Route A", option(avg=1.5), option(avg=1.25))
    assert msg == "Leaving 4 h later on Route A lowers the average risk from 1.50 to 1.25."
