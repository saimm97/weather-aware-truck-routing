import { describe, expect, it } from 'vitest'
import type { RouteOption } from '@/api/types'
import { checkpointDots, EMPTY, otherRoutes, routeBounds, singleRoute } from './geojson'

const route = (id: string, geometry: [number, number][]) =>
  ({
    id,
    geometry,
    checkpoints: [{ index: 0, lat: 40, lon: -100, level: 3 }],
  }) as unknown as RouteOption

const a = route('A', [
  [-100, 40],
  [-90, 42],
])
const b = route('B', [
  [-101, 39],
  [-95, 41],
])

describe('map geojson', () => {
  it('leaves the selected route out of the other routes', () => {
    const ids = otherRoutes([a, b], 'A').features.map((f) => f.properties?.id)
    expect(ids).toEqual(['B'])
  })
  it('returns an empty collection when nothing is selected', () => {
    expect(singleRoute(undefined)).toBe(EMPTY)
    expect(checkpointDots(undefined)).toBe(EMPTY)
  })
  it('colours checkpoint dots by risk and keeps their route and index', () => {
    const props = checkpointDots(a).features[0].properties
    expect(props).toEqual({ routeId: 'A', index: 0, color: '#dc2626' })
  })
  it('bounds every route', () => {
    expect(routeBounds([a, b])).toEqual([
      [-101, 39],
      [-90, 42],
    ])
  })
})
