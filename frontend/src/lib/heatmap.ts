import type { FeatureCollection, Point } from 'geojson'
import type { ExpressionSpecification } from 'maplibre-gl'
import type { Heatmap } from '@/api/types'

export type HeatMetric = 'level' | 'wind' | 'rain' | 'snow'

export const HEAT_METRICS: { id: HeatMetric; label: string; max: number }[] = [
  { id: 'level', label: 'Overall risk', max: 4 },
  { id: 'wind', label: 'Wind', max: 55 },
  { id: 'rain', label: 'Rain', max: 1 },
  { id: 'snow', label: 'Snow', max: 3 },
]

/**
 * One GeoJSON point per grid cell with flat properties `level0..level48`, `wind0..` etc,
 * each normalised to 0..1. Moving the slider then only swaps the paint expression
 * (`["get", "level12"]`): no data is re-uploaded to the GPU, which keeps scrubbing smooth.
 * Flat keys are used because MapLibre stringifies nested arrays in GeoJSON properties.
 */
export function heatmapToGeoJSON(heatmap: Heatmap): FeatureCollection<Point> {
  return {
    type: 'FeatureCollection',
    features: heatmap.cells.map((cell) => {
      const properties: Record<string, number> = {}
      for (const { id, max } of HEAT_METRICS) {
        cell[id].forEach((value, hour) => {
          properties[`${id}${hour}`] = value == null ? 0 : Math.min(1, Math.max(0, value / max))
        })
      }
      return {
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [cell.lon, cell.lat] },
        properties,
      }
    }),
  }
}

export function weightExpression(metric: HeatMetric, hour: number): ExpressionSpecification {
  return ['coalesce', ['get', `${metric}${hour}`], 0]
}

export function radiusExpression(cellDeg: number): ExpressionSpecification {
  const pxAtZ0 = ((cellDeg * 512) / 360) * 1.4
  return ['interpolate', ['exponential', 2], ['zoom'], 0, pxAtZ0, 9, pxAtZ0 * 2 ** 9]
}

/** Highest value of one layer across the corridor at one hour, in its own units; null if no data. */
export function heatPeak(heatmap: Heatmap, metric: HeatMetric, hour: number): number | null {
  let peak: number | null = null
  for (const cell of heatmap.cells) {
    const value = cell[metric][hour]
    if (value != null && (peak == null || value > peak)) peak = value
  }
  return peak
}
