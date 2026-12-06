import { useMemo, useRef, useState } from 'react'
import Map, {
  type MapLayerMouseEvent,
  type MapRef,
  NavigationControl,
  ScaleControl,
} from 'react-map-gl/maplibre'
import type { PlanResponse } from '@/api/types'
import type { Theme } from '@/hooks/useTheme'
import { type HeatMetric, heatmapToGeoJSON } from '@/lib/heatmap'
import { truckPositionAt } from '@/lib/position'
import { riskGradient } from '@/lib/risk'
import { slotTime } from '@/lib/time'
import { CheckpointPopup } from './CheckpointPopup'
import { EMPTY, checkpointDots, otherRoutes, singleRoute } from './geojson'
import { AlternativeRoutesLayer } from './layers/AlternativeRoutesLayer'
import { CHECKPOINT_LAYER_ID, CheckpointDotsLayer } from './layers/CheckpointDotsLayer'
import { HeatmapLayer } from './layers/HeatmapLayer'
import { SelectedRouteLayer } from './layers/SelectedRouteLayer'
import { DEFAULT_PADDING, type FitPadding, MAP_STYLES, US_VIEW } from './mapStyle'
import { EndpointMarkers } from './markers/EndpointMarkers'
import { RouteLabelMarker } from './markers/RouteLabelMarker'
import { TruckMarker } from './markers/TruckMarker'
import type { CheckpointRef } from './types'
import { useFitRoutes } from './useFitRoutes'

export type { CheckpointRef } from './types'

interface Props {
  plan: PlanResponse | undefined
  selectedRouteId: string | null
  onSelectRoute: (id: string) => void
  hour: number
  metric: HeatMetric
  showHeatmap: boolean
  focusCheckpoint: CheckpointRef | null
  theme: Theme
  /** Space covered by overlays (panel, dock) so the routes are framed in the visible area. */
  fitPadding?: FitPadding
}

const INTERACTIVE_LAYERS = [CHECKPOINT_LAYER_ID, 'route-lines', 'selected-line']

export function MapView({
  plan,
  selectedRouteId,
  onSelectRoute,
  hour,
  metric,
  showHeatmap,
  focusCheckpoint,
  theme,
  fitPadding = DEFAULT_PADDING,
}: Props) {
  const mapRef = useRef<MapRef>(null)
  const [clicked, setClicked] = useState<CheckpointRef | null>(null)
  const [cursor, setCursor] = useState('')
  useFitRoutes(mapRef, plan, fitPadding)

  const selectedRoute = plan?.routes.find((r) => r.id === selectedRouteId)
  // Heavy GeoJSON is rebuilt only when a new plan arrives, never on slider moves.
  const heatData = useMemo(() => (plan ? heatmapToGeoJSON(plan.heatmap) : EMPTY), [plan])
  const altData = useMemo(() => otherRoutes(plan?.routes ?? [], selectedRouteId), [plan, selectedRouteId])
  const selectedData = useMemo(() => singleRoute(selectedRoute), [selectedRoute])
  const dotData = useMemo(() => checkpointDots(selectedRoute), [selectedRoute])
  const gradient = useMemo(() => (selectedRoute ? riskGradient(selectedRoute) : null), [selectedRoute])

  const popupRef = focusCheckpoint ?? clicked
  const popupRoute = plan?.routes.find((r) => r.id === popupRef?.routeId)
  const popupCp = popupRoute?.checkpoints[popupRef?.index ?? -1]

  const truck =
    plan && selectedRoute ? truckPositionAt(selectedRoute, slotTime(plan.heatmap.start, hour)) : null

  const onClick = (e: MapLayerMouseEvent) => {
    const feature = e.features?.[0]
    if (!feature) return setClicked(null)
    const props = feature.properties as { routeId?: string; index?: number; id?: string }
    if (feature.layer.id === CHECKPOINT_LAYER_ID && props.routeId != null && props.index != null) {
      setClicked({ routeId: props.routeId, index: Number(props.index) })
      onSelectRoute(props.routeId)
    } else if (props.id) {
      onSelectRoute(props.id)
    }
  }

  return (
    <Map
      ref={mapRef}
      initialViewState={US_VIEW}
      mapStyle={MAP_STYLES[theme]}
      style={{ width: '100%', height: '100%' }}
      interactiveLayerIds={INTERACTIVE_LAYERS}
      onClick={onClick}
      onMouseEnter={() => setCursor('pointer')}
      onMouseLeave={() => setCursor('')}
      cursor={cursor}
      attributionControl={{ compact: true }}
    >
      <NavigationControl position="top-right" showCompass={false} />
      <ScaleControl position="bottom-right" unit="imperial" />

      {/* Sources are always mounted (empty when idle) so layer order never changes. */}
      <HeatmapLayer
        data={heatData}
        visible={showHeatmap}
        metric={metric}
        hour={hour}
        cellDeg={plan?.heatmap.cell_deg ?? 0.3}
      />
      <AlternativeRoutesLayer data={altData} theme={theme} />
      <SelectedRouteLayer data={selectedData} gradient={gradient} theme={theme} />
      <CheckpointDotsLayer data={dotData} theme={theme} />

      {plan?.routes.map((r) => (
        <RouteLabelMarker
          key={`label-${r.id}`}
          route={r}
          selected={r.id === selectedRouteId}
          onSelect={onSelectRoute}
        />
      ))}
      {plan?.routes[0] && <EndpointMarkers route={plan.routes[0]} />}
      {truck?.state === 'driving' && <TruckMarker lat={truck.lat} lon={truck.lon} />}
      {popupRoute && popupCp && (
        <CheckpointPopup route={popupRoute} checkpoint={popupCp} onClose={() => setClicked(null)} />
      )}
    </Map>
  )
}
