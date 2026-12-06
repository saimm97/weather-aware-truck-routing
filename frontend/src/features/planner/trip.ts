import type { IntervalMiles, Place, PlanRequest } from '@/api/types'
import { nextFullHour, toLocalInputValue } from '@/lib/format'
import { DAY_MS, HOUR_MS } from '@/lib/time'

/** What the user is editing in the trip bar (strings mirror the inputs). */
export interface TripDraft {
  origin: Place | null
  destination: Place | null
  departure: string // datetime-local value in the browser's time zone
  load: string
  interval: IntervalMiles
  hos: boolean
}

export const MAX_DAYS_AHEAD = 7

export function newDraft(): TripDraft {
  return {
    origin: null,
    destination: null,
    departure: toLocalInputValue(nextFullHour()),
    load: '38000',
    interval: 25,
    hos: false,
  }
}

/** Client-side checks mirroring the API's rules. Returns field errors, or a ready request. */
export function validateDraft(
  draft: TripDraft,
  now = Date.now(),
): { errors: Record<string, string>; request?: PlanRequest } {
  const errors: Record<string, string> = {}
  const loadLb = Number(draft.load)
  const departAt = new Date(draft.departure)
  if (!draft.origin) errors.origin = 'Choose an origin from the list.'
  if (!draft.destination) errors.destination = 'Choose a destination from the list.'
  if (draft.load.trim() === '' || !Number.isFinite(loadLb) || loadLb < 0 || loadLb > 80_000)
    errors.load = 'Load must be 0 to 80,000 lb.'
  if (Number.isNaN(departAt.getTime())) errors.departure = 'Enter a departure time.'
  else if (departAt.getTime() < now - HOUR_MS) errors.departure = 'Departure is in the past.'
  else if (departAt.getTime() > now + MAX_DAYS_AHEAD * DAY_MS)
    errors.departure = `Forecasts reach ${MAX_DAYS_AHEAD} days ahead.`
  if (Object.keys(errors).length || !draft.origin || !draft.destination) return { errors }
  return {
    errors,
    request: {
      origin: draft.origin,
      destination: draft.destination,
      departure_at: departAt.toISOString(),
      load_weight_lb: Math.round(loadLb),
      interval_miles: draft.interval,
      hos_enabled: draft.hos,
    },
  }
}

const samePlace = (a: Place | null, b: Place | null) =>
  a === b || (a != null && b != null && a.lat === b.lat && a.lon === b.lon)

/** True when two drafts would ask the API for the same plan. */
export function sameTrip(a: TripDraft, b: TripDraft): boolean {
  return (
    samePlace(a.origin, b.origin) &&
    samePlace(a.destination, b.destination) &&
    a.departure === b.departure &&
    a.load.trim() === b.load.trim() &&
    a.interval === b.interval &&
    a.hos === b.hos
  )
}
