import type { FeatureCollection } from 'geojson'
import type { HeatmapLayerSpecification, LngLatBoundsLike } from 'maplibre-gl'
import { useEffect, useMemo, useRef, useState } from 'react'
import Map, {
  Layer,
  Marker,
  NavigationControl,
  Popup,
  ScaleControl,
  Source,
  type MapLayerMouseEvent,
  type MapRef,
} from 'react-map-gl/maplibre'
import { Truck } from 'lucide-react'
import type { PlanResponse } from '../api/types'
import type { Theme } from '../hooks/useTheme'
import { formatDateTime, formatDuration } from '../lib/format'
import { heatmapToGeoJSON, radiusExpression, weightExpression, type HeatMetric } from '../lib/heatmap'
import { truckPositionAt } from '../lib/position'
import { riskGradient, riskInfo } from '../lib/risk'

// Free, keyless OpenFreeMap vector styles. VITE_MAP_STYLE_URL overrides both if set.
const MAP_STYLES: Record<Theme, string> = {
  light: import.meta.env.VITE_MAP_STYLE_URL || 'https://tiles.openfreemap.org/styles/positron',
  dark: import.meta.env.VITE_MAP_STYLE_URL || 'https://tiles.openfreemap.org/styles/dark',
}
const EMPTY: FeatureCollection = { type: 'FeatureCollection', features: [] }
const DEFAULT_PADDING = { top: 60, bottom: 60, left: 60, right: 60 }
const US_VIEW = { longitude: -96, latitude: 38.5, zoom: 3.6 }

export interface CheckpointRef {
  routeId: string
  index: number
}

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
  fitPadding?: { top: number; bottom: number; left: number; right: number }
}

const HEAT_COLOR: HeatmapLayerSpecification['paint'] = {
  'heatmap-color': [
    'interpolate',
    ['linear'],
    ['heatmap-density'],
    0,
    'rgba(0,0,0,0)',
    0.12,
    'rgba(234,179,8,0)',
    0.25,
    'rgba(234,179,8,0.45)',
    0.5,
    'rgba(234,88,12,0.55)',
    0.75,
    'rgba(220,38,38,0.6)',
    1,
    'rgba(126,34,206,0.7)',
  ],
  'heatmap-opacity': ['interpolate', ['linear'], ['zoom'], 7, 0.85, 10, 0.3],
}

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

  // Heavy GeoJSON is rebuilt only when a new plan arrives, never on slider moves.
  const heatData = useMemo(() => (plan ? heatmapToGeoJSON(plan.heatmap) : EMPTY), [plan])

  const selectedRoute = plan?.routes.find((r) => r.id === selectedRouteId)

  const altData = useMemo<FeatureCollection>(
    () => ({
      type: 'FeatureCollection',
      features: (plan?.routes ?? [])
        .filter((r) => r.id !== selectedRouteId)
        .map((r) => ({
          type: 'Feature',
          properties: { id: r.id },
          geometry: { type: 'LineString', coordinates: r.geometry },
        })),
    }),
    [plan, selectedRouteId],
  )

  const selectedData = useMemo<FeatureCollection>(
    () =>
      selectedRoute
        ? {
            type: 'FeatureCollection',
            features: [
              {
                type: 'Feature',
                properties: { id: selectedRoute.id },
                geometry: { type: 'LineString', coordinates: selectedRoute.geometry },
              },
            ],
          }
        : EMPTY,
    [selectedRoute],
  )
  const gradient = useMemo(() => (selectedRoute ? riskGradient(selectedRoute) : null), [selectedRoute])

  const checkpointData = useMemo<FeatureCollection>(
    () => ({
      type: 'FeatureCollection',
      features: (selectedRoute?.checkpoints ?? []).map((cp) => ({
        type: 'Feature' as const,
        properties: { routeId: selectedRoute!.id, index: cp.index, color: riskInfo(cp.level).color },
        geometry: { type: 'Point' as const, coordinates: [cp.lon, cp.lat] },
      })),
    }),
    [selectedRoute],
  )

  // Fit the camera to all routes whenever a new plan arrives.
  useEffect(() => {
    if (!plan?.routes.length) return
    let minX = 180,
      minY = 90,
      maxX = -180,
      maxY = -90
    for (const r of plan.routes)
      for (const [x, y] of r.geometry) {
        minX = Math.min(minX, x)
        maxX = Math.max(maxX, x)
        minY = Math.min(minY, y)
        maxY = Math.max(maxY, y)
      }
    const bounds: LngLatBoundsLike = [
      [minX, minY],
      [maxX, maxY],
    ]
    // Wait a frame: the results panel mounts with the plan and shrinks the map first.
    const frame = requestAnimationFrame(() => {
      mapRef.current?.resize()
      mapRef.current?.fitBounds(bounds, { padding: fitPadding, duration: 900 })
    })
    return () => cancelAnimationFrame(frame)
  }, [plan, fitPadding])

  const popupRef = focusCheckpoint ?? clicked
  const popupRoute = plan?.routes.find((r) => r.id === popupRef?.routeId)
  const popupCp = popupRoute?.checkpoints[popupRef?.index ?? -1]

  const slotTime = plan ? Date.parse(plan.heatmap.start) + hour * 3_600_000 : 0
  const truck = selectedRoute ? truckPositionAt(selectedRoute, slotTime) : null

  const onClick = (e: MapLayerMouseEvent) => {
    const feature = e.features?.[0]
    if (!feature) return setClicked(null)
    const props = feature.properties as { routeId?: string; index?: number; id?: string }
    if (feature.layer.id === 'checkpoints' && props.routeId != null && props.index != null) {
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
      interactiveLayerIds={['checkpoints', 'route-lines', 'selected-line']}
      onClick={onClick}
      onMouseEnter={() => setCursor('pointer')}
      onMouseLeave={() => setCursor('')}
      cursor={cursor}
      attributionControl={{ compact: true }}
    >
      <NavigationControl position="top-right" showCompass={false} />
      <ScaleControl position="bottom-right" unit="imperial" />

      {/* Sources are always mounted (empty when idle) so layer order never changes. */}
      <Source id="heat" type="geojson" data={heatData}>
        <Layer
          id="heat-layer"
          type="heatmap"
          layout={{ visibility: showHeatmap ? 'visible' : 'none' }}
          paint={{
            ...HEAT_COLOR,
            'heatmap-weight': weightExpression(metric, hour),
            'heatmap-radius': radiusExpression(plan?.heatmap.cell_deg ?? 0.3),
            'heatmap-intensity': 1.2,
          }}
        />
      </Source>

      {/* Alternatives: quiet grey so the chosen route stands out; click to select. */}
      <Source id="alt-routes" type="geojson" data={altData}>
        <Layer
          id="alt-casing"
          type="line"
          layout={{ 'line-join': 'round', 'line-cap': 'round' }}
          paint={{ 'line-color': theme === 'dark' ? '#0f172a' : '#ffffff', 'line-width': 7 }}
        />
        <Layer
          id="route-lines"
          type="line"
          layout={{ 'line-join': 'round', 'line-cap': 'round' }}
          paint={{ 'line-color': theme === 'dark' ? '#64748b' : '#94a3b8', 'line-width': 4 }}
        />
      </Source>

      {/* Selected route: coloured along its length by the risk at each checkpoint's stretch. */}
      <Source id="selected-route" type="geojson" data={selectedData} lineMetrics>
        <Layer
          id="selected-casing"
          type="line"
          layout={{ 'line-join': 'round', 'line-cap': 'round' }}
          paint={{
            'line-color': theme === 'dark' ? '#f8fafc' : '#0f172a',
            'line-width': 10,
            'line-opacity': 0.9,
          }}
        />
        {gradient && (
          <Layer
            id="selected-line"
            type="line"
            layout={{ 'line-join': 'round', 'line-cap': 'round' }}
            paint={{ 'line-width': 6, 'line-gradient': gradient }}
          />
        )}
      </Source>

      <Source id="checkpoints" type="geojson" data={checkpointData}>
        <Layer
          id="checkpoints"
          type="circle"
          paint={{
            'circle-color': ['get', 'color'],
            'circle-radius': ['interpolate', ['linear'], ['zoom'], 4, 3.5, 9, 7],
            'circle-stroke-color': theme === 'dark' ? '#0f172a' : '#ffffff',
            'circle-stroke-width': 1.5,
          }}
        />
      </Source>

      {plan?.routes.map((r) => {
        const mid = r.checkpoints[Math.floor(r.checkpoints.length / 2)]
        const selected = r.id === selectedRouteId
        return (
          <Marker
            key={`label-${r.id}`}
            longitude={mid.lon}
            latitude={mid.lat}
            anchor="bottom"
            offset={[0, -6]}
            onClick={(e) => {
              e.originalEvent.stopPropagation()
              onSelectRoute(r.id)
            }}
          >
            <button
              type="button"
              aria-label={`Show ${r.label}`}
              className={`flex cursor-pointer items-center gap-1.5 rounded-full border py-1 pr-2.5 pl-1 text-[11px] font-medium shadow-md ${
                selected
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'bg-card text-card-foreground'
              }`}
            >
              <span
                className={`flex size-5 items-center justify-center rounded-full text-[10px] font-bold ${
                  selected ? 'bg-white/20' : 'bg-muted'
                }`}
              >
                {r.id}
              </span>
              <span className="tabular-nums">{formatDuration(r.trip_time_s)}</span>
              {r.recommended && <span className="text-[10px] font-semibold opacity-90">Safest</span>}
            </button>
          </Marker>
        )
      })}

      {plan && plan.routes[0] && (
        <>
          <Marker longitude={plan.routes[0].checkpoints[0].lon} latitude={plan.routes[0].checkpoints[0].lat}>
            <div
              className="size-4 rounded-full border-2 border-background bg-foreground shadow"
              title="Origin"
            />
          </Marker>
          <Marker
            longitude={plan.routes[0].checkpoints.at(-1)!.lon}
            latitude={plan.routes[0].checkpoints.at(-1)!.lat}
          >
            <div
              className="size-4 rotate-45 border-2 border-background bg-foreground shadow"
              title="Destination"
            />
          </Marker>
        </>
      )}

      {truck && truck.state === 'driving' && (
        <Marker longitude={truck.lon} latitude={truck.lat}>
          <div
            className="flex size-8 items-center justify-center rounded-full border-2 border-background bg-foreground text-background shadow-lg"
            title="Truck position at the slider time"
          >
            <Truck className="size-4" />
          </div>
        </Marker>
      )}

      {popupRoute && popupCp && (
        <Popup
          longitude={popupCp.lon}
          latitude={popupCp.lat}
          anchor="bottom"
          offset={12}
          closeOnClick={false}
          onClose={() => setClicked(null)}
          maxWidth="270px"
        >
          <div className="grid gap-1.5 text-xs">
            <div className="flex items-center justify-between gap-3 pr-5">
              <p className="font-semibold">
                {popupRoute.label} · mile {Math.round(popupCp.mile)}
              </p>
              <span
                className="rounded-full px-2 py-0.5 text-[10px] font-semibold text-white"
                style={{ backgroundColor: riskInfo(popupCp.level).color }}
              >
                {riskInfo(popupCp.level).label}
              </span>
            </div>
            <p className="text-muted-foreground">ETA {formatDateTime(popupCp.eta)}</p>
            {popupCp.weather && (
              <dl className="grid grid-cols-3 gap-1 rounded-md bg-muted p-1.5 text-center tabular-nums">
                <div>
                  <dt className="text-[10px] text-muted-foreground">Wind / gust</dt>
                  <dd className="font-medium">
                    {popupCp.weather.wind_mph.toFixed(0)}
                    {popupCp.weather.gust_mph != null && `/${popupCp.weather.gust_mph.toFixed(0)}`} mph
                  </dd>
                </div>
                <div>
                  <dt className="text-[10px] text-muted-foreground">Rain</dt>
                  <dd className="font-medium">{popupCp.weather.rain_in_hr.toFixed(2)} in/h</dd>
                </div>
                <div>
                  <dt className="text-[10px] text-muted-foreground">Snow</dt>
                  <dd className="font-medium">{popupCp.weather.snow_in_hr.toFixed(1)} in/h</dd>
                </div>
              </dl>
            )}
            {popupCp.weather?.temp_f != null && (
              <p className="text-muted-foreground">{popupCp.weather.temp_f}°F</p>
            )}
            {popupCp.reasons.length > 0 && (
              <ul className="list-disc pl-4 text-muted-foreground">
                {popupCp.reasons.map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
            )}
          </div>
        </Popup>
      )}
    </Map>
  )
}
