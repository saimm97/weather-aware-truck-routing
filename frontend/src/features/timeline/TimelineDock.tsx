import { Pause, Play } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Slider } from '@/components/ui/slider'
import { Switch } from '@/components/ui/switch'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import type { RouteOption } from '@/api/types'
import { formatDateTime } from '@/lib/format'
import { HEAT_METRICS, type HeatMetric } from '@/lib/heatmap'
import { truckPositionAt } from '@/lib/position'
import { RISK_LEVELS } from '@/lib/risk'
import { slotTime } from '@/lib/time'
import { TripProfile } from './TripProfile'

interface Props {
  route: RouteOption
  start: string
  hours: number
  hour: number
  onHourChange: (hour: number) => void
  metric: HeatMetric
  onMetricChange: (metric: HeatMetric) => void
  heatmapVisible: boolean
  onHeatmapVisibleChange: (visible: boolean) => void
  onHoverCheckpoint: (index: number | null) => void
}

const PLAY_STEP_MS = 450

export function TimelineDock(props: Props) {
  const { route, start, hours, hour, onHourChange } = props
  const [playing, setPlaying] = useState(false)

  useEffect(() => {
    if (!playing) return
    const id = window.setInterval(() => onHourChange((hour + 1) % (hours + 1)), PLAY_STEP_MS)
    return () => window.clearInterval(id)
  }, [playing, hour, hours, onHourChange])

  const time = new Date(slotTime(start, hour))
  const truck = truckPositionAt(route, time.getTime())
  const truckStatus =
    truck.state === 'driving'
      ? `truck at mile ${Math.round(truck.mile)}`
      : truck.state === 'arrived'
        ? 'truck has arrived'
        : 'before departure'

  return (
    <div className="rounded-2xl border bg-card/95 p-3 text-card-foreground shadow-xl backdrop-blur">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Button
          size="icon"
          className="size-9 rounded-full"
          onClick={() => setPlaying((p) => !p)}
          aria-label={playing ? 'Pause forecast animation' : 'Play forecast animation'}
        >
          {playing ? <Pause className="fill-current" /> : <Play className="fill-current" />}
        </Button>
        <div className="min-w-40">
          <p className="text-sm font-semibold tabular-nums">{formatDateTime(time)}</p>
          <p className="text-xs text-muted-foreground tabular-nums">
            +{hour} h after departure · {truckStatus}
          </p>
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <Switch
              id="heatmap-visible"
              checked={props.heatmapVisible}
              onCheckedChange={props.onHeatmapVisibleChange}
            />
            <Label htmlFor="heatmap-visible" className="text-xs">
              Weather heatmap
            </Label>
          </div>
          <ToggleGroup
            type="single"
            value={props.metric}
            onValueChange={(v) => v && props.onMetricChange(v as HeatMetric)}
            aria-label="Heatmap layer"
            disabled={!props.heatmapVisible}
          >
            {HEAT_METRICS.map((m) => (
              <ToggleGroupItem
                key={m.id}
                value={m.id}
                className="h-8 px-2.5 text-xs data-[state=on]:bg-primary data-[state=on]:text-primary-foreground"
              >
                {m.id === 'level' ? 'Risk' : m.label}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </div>
      </div>

      <Slider
        className="mt-3"
        min={0}
        max={hours}
        step={1}
        value={[hour]}
        onValueChange={([h]) => {
          setPlaying(false)
          onHourChange(h)
        }}
        aria-label="Forecast hour"
      />
      <div className="mt-1 flex justify-between text-[10px] text-muted-foreground tabular-nums">
        {[0, 12, 24, 36, 48].map((h) => (
          <span key={h}>{h} h</span>
        ))}
      </div>

      <div className="mt-2 border-t pt-2">
        <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-medium text-muted-foreground">
            Risk along {route.label} · weather at the truck's ETA
          </p>
          <ul className="flex flex-wrap gap-x-3 gap-y-1" aria-label="Risk legend">
            {RISK_LEVELS.map((l) => (
              <li key={l.label} className="flex items-center gap-1 text-[11px] text-muted-foreground">
                <span className="size-2 rounded-full" style={{ backgroundColor: l.color }} />
                {l.label}
              </li>
            ))}
          </ul>
        </div>
        <TripProfile
          route={route}
          truckMile={truck.state === 'driving' ? truck.mile : null}
          onHover={props.onHoverCheckpoint}
        />
      </div>
    </div>
  )
}
