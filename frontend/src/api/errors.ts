import type { ApiError } from './client'

/** API field names mapped to the trip bar fields that show their errors. */
const FIELD_NAMES: Record<string, string> = {
  origin: 'origin',
  destination: 'destination',
  departure_at: 'departure',
  load_weight_lb: 'load',
  interval_miles: 'interval',
}

/** Field errors from a 400 response, keyed by trip bar field. Unknown fields are dropped. */
export function mapFieldErrors(error: ApiError | null): Record<string, string> {
  const out: Record<string, string> = {}
  for (const [key, value] of Object.entries(error?.fields ?? {})) {
    const field = FIELD_NAMES[key]
    if (field) out[field] = Array.isArray(value) ? String(value[0]) : String(value)
  }
  return out
}
