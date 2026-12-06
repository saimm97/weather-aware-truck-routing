import { useMemo, useState } from 'react'
import type { RouteOption } from '@/api/types'
import { useElementWidth } from '@/hooks/useElementWidth'
import { HoverReadout } from './HoverReadout'
import { MileAxis } from './MileAxis'
import { ProfileBars } from './ProfileBars'
import { ProfileGrid } from './ProfileGrid'
import { HEIGHT, PAD, mileTicks, nearestCheckpoint, profileScale } from './scale'
import { TruckCursor } from './TruckCursor'

interface Props {
  route: RouteOption
  truckMile: number | null
  onHover: (index: number | null) => void
}

/**
 * Risk along the trip: x = miles from origin (with the clock time the truck passes each tick),
 * y = risk level. Each bar is one checkpoint's stretch of road. Drawn as plain SVG: ~150 rects,
 * no chart library needed.
 */
export function TripProfile({ route, truckMile, onHover }: Props) {
  const [ref, width] = useElementWidth<HTMLDivElement>()
  const [hovered, setHovered] = useState<number | null>(null)
  const total = route.distance_miles || 1
  const scale = profileScale(width, total)
  const ticks = useMemo(() => mileTicks(total, scale.plotW), [total, scale.plotW])

  const hover = (index: number | null) => {
    if (index === hovered) return // mousemove fires per pixel; only report a new checkpoint
    setHovered(index)
    onHover(index)
  }
  const hoveredCp = hovered == null ? null : route.checkpoints[hovered]

  return (
    <div ref={ref} className="relative w-full select-none">
      {width > 0 && (
        <svg
          width={width}
          height={HEIGHT}
          role="img"
          aria-label={`Risk profile along ${route.label}`}
          onMouseMove={(e) => {
            const mile =
              ((e.clientX - e.currentTarget.getBoundingClientRect().left - PAD.left) / scale.plotW) * total
            hover(nearestCheckpoint(route.checkpoints, mile))
          }}
          onMouseLeave={() => hover(null)}
        >
          <ProfileGrid scale={scale} />
          <ProfileBars checkpoints={route.checkpoints} scale={scale} hovered={hovered} />
          <MileAxis route={route} ticks={ticks} scale={scale} />
          {truckMile != null && <TruckCursor mile={truckMile} scale={scale} />}
        </svg>
      )}
      {hoveredCp && <HoverReadout checkpoint={hoveredCp} />}
    </div>
  )
}
