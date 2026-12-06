"""Turn distance along a route into time: provider time anchors + optional HOS rest stops."""

from __future__ import annotations

from bisect import bisect_left

HOUR = 3600.0
MAX_DRIVING_PER_SHIFT_S = 11 * HOUR
OFF_DUTY_RESET_S = 10 * HOUR
BREAK_AFTER_DRIVING_S = 8 * HOUR
BREAK_S = 0.5 * HOUR


def build_time_anchors(
    instruction_anchors: list[tuple[float, float]], total_m: float, total_s: float
) -> list[tuple[float, float]]:
    """Sorted (offset_m, driving_seconds) pairs, always starting at (0,0) and ending at total."""
    anchors = {0.0: 0.0}
    for offset_m, seconds in instruction_anchors:
        if 0 < offset_m < total_m and 0 <= seconds <= total_s:
            anchors[float(offset_m)] = float(seconds)
    anchors[float(total_m)] = float(total_s)
    pairs = sorted(anchors.items())
    # Guard against provider noise: time must never go backwards along the route.
    monotonic: list[tuple[float, float]] = []
    for offset, seconds in pairs:
        if monotonic and seconds < monotonic[-1][1]:
            seconds = monotonic[-1][1]
        monotonic.append((offset, seconds))
    return monotonic


def driving_seconds_at(anchors: list[tuple[float, float]], offset_m: float) -> float:
    if offset_m <= 0:
        return 0.0
    if offset_m >= anchors[-1][0]:
        return anchors[-1][1]
    i = bisect_left(anchors, offset_m, key=lambda a: a[0])  # no per-call copy of the offsets
    (o1, t1), (o2, t2) = anchors[i - 1], anchors[i]
    return t1 + (t2 - t1) * (offset_m - o1) / (o2 - o1)


def elapsed_with_hos(driving_s: float) -> float:
    """Wall-clock time needed to drive `driving_s` seconds when HOS rest stops are taken."""
    if driving_s <= 0:
        return 0.0
    full_shifts = int(driving_s // MAX_DRIVING_PER_SHIFT_S)
    if full_shifts and driving_s % MAX_DRIVING_PER_SHIFT_S == 0:
        full_shifts -= 1
    elapsed = driving_s + full_shifts * (BREAK_S + OFF_DUTY_RESET_S)
    remaining = driving_s - full_shifts * MAX_DRIVING_PER_SHIFT_S
    if remaining > BREAK_AFTER_DRIVING_S:
        elapsed += BREAK_S
    return elapsed
