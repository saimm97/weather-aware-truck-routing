import type { FeatureCollection } from 'geojson'
import { Layer, Source } from 'react-map-gl/maplibre'
import type { Theme } from '@/hooks/useTheme'
import { LINE_COLORS, ROUND_LINE } from '../mapStyle'

/** Alternatives: quiet grey so the chosen route stands out; click to select. */
export function AlternativeRoutesLayer({ data, theme }: { data: FeatureCollection; theme: Theme }) {
  const colors = LINE_COLORS[theme]
  return (
    <Source id="alt-routes" type="geojson" data={data}>
      <Layer
        id="alt-casing"
        type="line"
        layout={ROUND_LINE}
        paint={{ 'line-color': colors.altCasing, 'line-width': 7 }}
      />
      <Layer
        id="route-lines"
        type="line"
        layout={ROUND_LINE}
        paint={{ 'line-color': colors.altLine, 'line-width': 4 }}
      />
    </Source>
  )
}
