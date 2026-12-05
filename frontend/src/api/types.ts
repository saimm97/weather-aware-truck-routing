export type RiskLevel = 0 | 1 | 2 | 3 | 4
export type IntervalMiles = 10 | 25 | 50

export interface Place {
  label: string
  lat: number
  lon: number
}

export interface PlanRequest {
  origin: Place
  destination: Place
  departure_at: string
  load_weight_lb: number
  interval_miles: IntervalMiles
  hos_enabled: boolean
}

export interface WeatherSample {
  wind_mph: number
  gust_mph: number | null
  rain_in_hr: number
  snow_in_hr: number
  temp_f: number | null
  weather_code: number | null
}

export interface Checkpoint {
  index: number
  mile: number
  lat: number
  lon: number
  eta: string
  miles_covered: number
  level: RiskLevel | null
  reasons: string[]
  weather: WeatherSample | null
}

export interface RouteSummary {
  no_travel_miles: number
  severe_miles: number
  high_miles: number
  moderate_miles: number
  low_miles: number
  unknown_miles: number
  avg_risk: number
  max_level: RiskLevel
}

export interface RouteOption {
  id: string
  label: string
  strategy: string
  geometry: [number, number][]
  distance_miles: number
  driving_time_s: number
  trip_time_s: number
  traffic_delay_s: number
  departure_at: string
  arrival_at: string
  summary: RouteSummary
  checkpoints: Checkpoint[]
  rank: number
  recommended: boolean
}

export interface HeatmapCell {
  lat: number
  lon: number
  level: (number | null)[]
  wind: (number | null)[]
  rain: (number | null)[]
  snow: (number | null)[]
}

export interface Heatmap {
  start: string
  hours: number
  cell_deg: number
  cells: HeatmapCell[]
}

export interface AdvisorOption {
  offset_hours: number
  departure_at: string
  route_id: string
  no_travel_miles: number
  severe_miles: number
  high_miles: number
  avg_risk: number
  max_level: RiskLevel
}

export interface PlanResponse {
  routes: RouteOption[]
  recommendation: {
    route_id: string
    headline: string
    reasons: string[]
    warnings: string[]
    criteria: string[]
  }
  heatmap: Heatmap
  departure_advisor: {
    options: AdvisorOption[]
    best_offset_hours: number
    message: string
  }
  notices: string[]
  meta: {
    departure_at: string
    load_weight_lb: number
    interval_miles: IntervalMiles
    hos_enabled: boolean
    generated_at: string
  }
}
