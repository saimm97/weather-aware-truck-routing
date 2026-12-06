import type { FeatureCollection } from 'geojson'
import { Layer, Source } from 'react-map-gl/maplibre'
import type { Theme } from '@/hooks/useTheme'
import { LINE_COLORS } from '../mapStyle'

export const CHECKPOINT_LAYER_ID = 'checkpoints'

export function CheckpointDotsLayer({ data, theme }: { data: FeatureCollection; theme: Theme }) {
  return (
    <Source id="checkpoints" type="geojson" data={data}>
      <Layer
        id={CHECKPOINT_LAYER_ID}
        type="circle"
        paint={{
          'circle-color': ['get', 'color'],
          'circle-radius': ['interpolate', ['linear'], ['zoom'], 4, 3.5, 9, 7],
          'circle-stroke-color': LINE_COLORS[theme].dotStroke,
          'circle-stroke-width': 1.5,
        }}
      />
    </Source>
  )
}
