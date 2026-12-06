import type { FeatureCollection } from 'geojson'
import type { ExpressionSpecification } from 'maplibre-gl'
import { Layer, Source } from 'react-map-gl/maplibre'
import type { Theme } from '@/hooks/useTheme'
import { LINE_COLORS, ROUND_LINE } from '../mapStyle'

interface Props {
  data: FeatureCollection
  /** Risk colours along the line; null while no route is selected. */
  gradient: ExpressionSpecification | null
  theme: Theme
}

/** Selected route: coloured along its length by the risk at each checkpoint's stretch. */
export function SelectedRouteLayer({ data, gradient, theme }: Props) {
  return (
    <Source id="selected-route" type="geojson" data={data} lineMetrics>
      <Layer
        id="selected-casing"
        type="line"
        layout={ROUND_LINE}
        paint={{ 'line-color': LINE_COLORS[theme].selectedCasing, 'line-width': 10, 'line-opacity': 0.9 }}
      />
      {gradient && (
        <Layer
          id="selected-line"
          type="line"
          layout={ROUND_LINE}
          paint={{ 'line-width': 6, 'line-gradient': gradient }}
        />
      )}
    </Source>
  )
}
