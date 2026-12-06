import type { FeatureCollection } from 'geojson'
import { Layer, Source } from 'react-map-gl/maplibre'
import { type HeatMetric, radiusExpression, weightExpression } from '@/lib/heatmap'
import { HEAT_COLOR } from '../mapStyle'

interface Props {
  data: FeatureCollection
  visible: boolean
  metric: HeatMetric
  hour: number
  cellDeg: number
}

/** Forecast heatmap. Changing the hour only swaps the paint expression, never the data. */
export function HeatmapLayer({ data, visible, metric, hour, cellDeg }: Props) {
  return (
    <Source id="heat" type="geojson" data={data}>
      <Layer
        id="heat-layer"
        type="heatmap"
        layout={{ visibility: visible ? 'visible' : 'none' }}
        paint={{
          ...HEAT_COLOR,
          'heatmap-weight': weightExpression(metric, hour),
          'heatmap-radius': radiusExpression(cellDeg),
          'heatmap-intensity': 1.2,
        }}
      />
    </Source>
  )
}
