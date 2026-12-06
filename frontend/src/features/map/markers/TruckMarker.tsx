import { Truck } from 'lucide-react'
import { Marker } from 'react-map-gl/maplibre'

export function TruckMarker({ lat, lon }: { lat: number; lon: number }) {
  return (
    <Marker longitude={lon} latitude={lat}>
      <div
        className="flex size-8 items-center justify-center rounded-full border-2 border-background bg-foreground text-background shadow-lg"
        title="Truck position at the slider time"
      >
        <Truck className="size-4" />
      </div>
    </Marker>
  )
}
