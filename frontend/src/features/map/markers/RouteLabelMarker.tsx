import { Marker } from 'react-map-gl/maplibre'
import type { RouteOption } from '@/api/types'
import { formatDuration } from '@/lib/format'
import { cn } from '@/lib/utils'

interface Props {
  route: RouteOption
  selected: boolean
  onSelect: (id: string) => void
}

/** Pill at the route's middle checkpoint: letter, trip time and a "Safest" tag. */
export function RouteLabelMarker({ route, selected, onSelect }: Props) {
  const mid = route.checkpoints[Math.floor(route.checkpoints.length / 2)]
  return (
    <Marker
      longitude={mid.lon}
      latitude={mid.lat}
      anchor="bottom"
      offset={[0, -6]}
      onClick={(e) => {
        e.originalEvent.stopPropagation()
        onSelect(route.id)
      }}
    >
      <button
        type="button"
        aria-label={`Show ${route.label}`}
        className={cn(
          'flex cursor-pointer items-center gap-1.5 rounded-full border py-1 pr-2.5 pl-1 text-[11px] font-medium shadow-md',
          selected ? 'border-primary bg-primary text-primary-foreground' : 'bg-card text-card-foreground',
        )}
      >
        <span
          className={cn(
            'flex size-5 items-center justify-center rounded-full text-[10px] font-bold',
            selected ? 'bg-white/20' : 'bg-muted',
          )}
        >
          {route.id}
        </span>
        <span className="tabular-nums">{formatDuration(route.trip_time_s)}</span>
        {route.recommended && <span className="text-[10px] font-semibold opacity-90">Safest</span>}
      </button>
    </Marker>
  )
}
