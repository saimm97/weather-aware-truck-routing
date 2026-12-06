import { describe, expect, it } from 'vitest'
import type { Heatmap } from '@/api/types'
import { heatPeak, heatmapToGeoJSON, weightExpression } from './heatmap'

const heatmap: Heatmap = {
  start: '2026-12-05T00:00:00Z',
  hours: 1,
  cell_deg: 0.3,
  cells: [{ lat: 40, lon: -100, level: [2, null], wind: [110, 0], rain: [0.5, 0], snow: [0, 3] }],
}

describe('heatmapToGeoJSON', () => {
  it('flattens and normalises hourly values', () => {
    const fc = heatmapToGeoJSON(heatmap)
    const props = fc.features[0].properties!
    expect(fc.features[0].geometry.coordinates).toEqual([-100, 40])
    expect(props.level0).toBe(0.5)
    expect(props.level1).toBe(0)
    expect(props.wind0).toBe(1)
    expect(props.snow1).toBe(1)
  })
  it('builds a per-hour weight expression', () => {
    expect(weightExpression('rain', 12)).toEqual(['coalesce', ['get', 'rain12'], 0])
  })
})

describe('heatPeak', () => {
  it('returns the highest value at that hour and null when there is no data', () => {
    expect(heatPeak(heatmap, 'rain', 0)).toBe(0.5)
    expect(heatPeak(heatmap, 'snow', 1)).toBe(3)
    expect(heatPeak(heatmap, 'level', 1)).toBeNull()
  })
})
