import { useCallback, useState } from 'react'
import type { PlanResponse } from '@/api/types'
import type { CheckpointRef } from '@/features/map/types'
import type { HeatMetric } from '@/lib/heatmap'

/** What the user is looking at: selected route, forecast hour, heatmap layer and focused checkpoint. */
export function usePlanView() {
  const [selectedRouteId, setSelectedRouteId] = useState<string | null>(null)
  const [hour, setHour] = useState(0)
  const [metric, setMetric] = useState<HeatMetric>('level')
  const [showHeatmap, setShowHeatmap] = useState(true)
  const [focus, setFocus] = useState<CheckpointRef | null>(null)

  /** Start every new plan on the recommended route at departure time. */
  const resetFor = useCallback((next: PlanResponse) => {
    setSelectedRouteId(next.recommendation.route_id)
    setHour(0)
    setFocus(null)
  }, [])

  const onHourChange = useCallback((h: number) => setHour(h), [])

  const focusCheckpoint = useCallback(
    (index: number | null) =>
      setFocus(index == null || selectedRouteId == null ? null : { routeId: selectedRouteId, index }),
    [selectedRouteId],
  )

  return {
    selectedRouteId,
    setSelectedRouteId,
    hour,
    onHourChange,
    metric,
    setMetric,
    showHeatmap,
    setShowHeatmap,
    focus,
    focusCheckpoint,
    resetFor,
  }
}
