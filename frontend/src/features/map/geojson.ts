import type { Feature, FeatureCollection, LineString } from 'geojson'
import type { LngLatBoundsLike } from 'maplibre-gl'
import type { RouteOption } from '@/api/types'
import { riskInfo } from '@/lib/risk'

export const EMPTY: FeatureCollection = { type: 'FeatureCollection', features: [] }

function routeLine(route: RouteOption): Feature<LineString> {
  return {
    type: 'Feature',
    properties: { id: route.id },
    geometry: { type: 'LineString', coordinates: route.geometry },
  }
}

/** Every route except `excludeId`, as clickable lines. */
export function otherRoutes(routes: RouteOption[], excludeId: string | null): FeatureCollection {
  return { type: 'FeatureCollection', features: routes.filter((r) => r.id !== excludeId).map(routeLine) }
}

export function singleRoute(route: RouteOption | undefined): FeatureCollection {
  return route ? { type: 'FeatureCollection', features: [routeLine(route)] } : EMPTY
}

/** Checkpoint dots coloured by risk; properties let a click find the checkpoint again. */
export function checkpointDots(route: RouteOption | undefined): FeatureCollection {
  if (!route) return EMPTY
  return {
    type: 'FeatureCollection',
    features: route.checkpoints.map((cp) => ({
      type: 'Feature' as const,
      properties: { routeId: route.id, index: cp.index, color: riskInfo(cp.level).color },
      geometry: { type: 'Point' as const, coordinates: [cp.lon, cp.lat] },
    })),
  }
}

/** South-west and north-east corners around every route's geometry. */
export function routeBounds(routes: RouteOption[]): LngLatBoundsLike {
  let minX = 180
  let minY = 90
  let maxX = -180
  let maxY = -90
  for (const r of routes)
    for (const [x, y] of r.geometry) {
      minX = Math.min(minX, x)
      maxX = Math.max(maxX, x)
      minY = Math.min(minY, y)
      maxY = Math.max(maxY, y)
    }
  return [
    [minX, minY],
    [maxX, maxY],
  ]
}
