import { type RefObject, useEffect } from 'react'
import type { MapRef } from 'react-map-gl/maplibre'
import type { PlanResponse } from '@/api/types'
import { routeBounds } from './geojson'
import type { FitPadding } from './mapStyle'

/** Fit the camera to all routes whenever a new plan arrives. */
export function useFitRoutes(
  mapRef: RefObject<MapRef | null>,
  plan: PlanResponse | undefined,
  padding: FitPadding,
) {
  useEffect(() => {
    if (!plan?.routes.length) return
    const bounds = routeBounds(plan.routes)
    // Wait a frame: the results panel mounts with the plan and shrinks the map first.
    const frame = requestAnimationFrame(() => {
      mapRef.current?.resize()
      mapRef.current?.fitBounds(bounds, { padding, duration: 900 })
    })
    return () => cancelAnimationFrame(frame)
  }, [mapRef, plan, padding])
}
