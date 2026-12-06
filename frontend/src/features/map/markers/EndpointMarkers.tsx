import { Marker } from 'react-map-gl/maplibre'
import type { RouteOption } from '@/api/types'

/** Origin (dot) and destination (diamond), taken from the route's first and last checkpoints. */
export function EndpointMarkers({ route }: { route: RouteOption }) {
  const origin = route.checkpoints[0]
  const destination = route.checkpoints.at(-1)!
  return (
    <>
      <Marker longitude={origin.lon} latitude={origin.lat}>
        <div className="size-4 rounded-full border-2 border-background bg-foreground shadow" title="Origin" />
      </Marker>
      <Marker longitude={destination.lon} latitude={destination.lat}>
        <div
          className="size-4 rotate-45 border-2 border-background bg-foreground shadow"
          title="Destination"
        />
      </Marker>
    </>
  )
}
