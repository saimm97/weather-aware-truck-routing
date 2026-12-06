import { useState } from 'react'
import { ChevronDown, ChevronUp, Pause, Play } from 'lucide-react'
import type { Heatmap, RouteOption } from '@/api/types'
import { Button } from '@/components/ui/button'
import { formatDateTime } from '@/lib/format'
import type { HeatMetric } from '@/lib/heatmap'
import { truckPositionAt, truckStatusLabel } from '@/lib/position'
import { slotTime } from '@/lib/time'
import { ForecastSlider } from './ForecastSlider'
import { HeatLegend } from './HeatLegend'
import { HeatmapControls } from './HeatmapControls'
import { RiskLegend } from './RiskLegend'
import { TripProfile } from './trip-profile/TripProfile'
import { usePlayback } from './usePlayback'

interface Props {
  route: RouteOption
  heatmap: Heatmap
  hour: number
  onHourChange: (hour: number) => void
  metric: HeatMetric
  onMetricChange: (metric: HeatMetric) => void
  heatmapVisible: boolean
  onHeatmapVisibleChange: (visible: boolean) => void
  onHoverCheckpoint: (index: number | null) => void
}

/** Bottom dock: forecast clock with playback, heatmap controls, and the risk profile of the route. */
export function TimelineDock(props: Props) {
  const { route, heatmap, hour, onHourChange } = props
  const { start, hours } = heatmap
  const playback = usePlayback(hour, hours, onHourChange)
  const time = new Date(slotTime(start, hour))
  const truck = truckPositionAt(route, time.getTime())
  const [chartOpen, setChartOpen] = useState(true)

  return (
    <div className="rounded-2xl border bg-card/95 p-3 text-card-foreground shadow-xl backdrop-blur">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Button
          size="icon"
          className="size-9 rounded-full"
          onClick={playback.toggle}
          aria-label={playback.playing ? 'Pause forecast animation' : 'Play forecast animation'}
        >
          {playback.playing ? <Pause className="fill-current" /> : <Play className="fill-current" />}
        </Button>
        <div className="min-w-40">
          <p className="text-sm font-semibold tabular-nums">{formatDateTime(time)}</p>
          <p className="text-xs text-muted-foreground tabular-nums">
            +{hour} h after departure · {truckStatusLabel(truck)}
          </p>
        </div>
        <HeatmapControls
          visible={props.heatmapVisible}
          onVisibleChange={props.onHeatmapVisibleChange}
          metric={props.metric}
          onMetricChange={props.onMetricChange}
        />
      </div>

      {props.heatmapVisible && (
        <div className="mt-1">
          <HeatLegend heatmap={heatmap} metric={props.metric} hour={hour} />
        </div>
      )}

      <ForecastSlider
        hour={hour}
        hours={hours}
        onChange={(h) => {
          playback.stop()
          onHourChange(h)
        }}
      />

      <div className="mt-2 border-t pt-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Button
            variant="ghost"
            size="sm"
            className="-ml-2 h-7 text-xs font-medium text-muted-foreground"
            onClick={() => setChartOpen((open) => !open)}
            aria-expanded={chartOpen}
          >
            {chartOpen ? <ChevronDown /> : <ChevronUp />}
            Risk along {route.label} · weather at the truck's ETA
          </Button>
          {chartOpen && <RiskLegend />}
        </div>
        {chartOpen && (
          <TripProfile
            route={route}
            truckMile={truck.state === 'driving' ? truck.mile : null}
            onHover={props.onHoverCheckpoint}
          />
        )}
      </div>
    </div>
  )
}
