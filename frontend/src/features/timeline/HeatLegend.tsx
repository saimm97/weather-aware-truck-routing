import type { Heatmap } from '@/api/types'
import { HEAT_METRICS, type HeatMetric, heatPeak } from '@/lib/heatmap'
import { RISK_LEVELS } from '@/lib/risk'

interface Props {
  heatmap: Heatmap
  metric: HeatMetric
  hour: number
}

/** Same stops as the map's heatmap colour ramp, so the bar matches what is drawn. */
const RAMP = 'linear-gradient(90deg, rgba(234,179,8,0.25), rgba(234,179,8,0.6), #ea580c, #dc2626, #7e22ce)'

const UNITS: Record<Exclude<HeatMetric, 'level'>, { unit: string; digits: number; none: string }> = {
  wind: { unit: 'mph', digits: 0, none: 'No wind data' },
  rain: { unit: 'in/h', digits: 2, none: 'No rain' },
  snow: { unit: 'in/h', digits: 1, none: 'No snow' },
}

/** What the heatmap colours mean for the chosen layer, and its strongest value at this hour. */
export function HeatLegend({ heatmap, metric, hour }: Props) {
  const peak = heatPeak(heatmap, metric, hour)
  const max = HEAT_METRICS.find((m) => m.id === metric)!.max
  const scale = metric === 'level' ? ['Low', 'No Travel'] : [`0`, `${max}+ ${UNITS[metric].unit}`]

  return (
    <div className="flex flex-wrap items-center justify-end gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
      <span className="font-medium text-foreground">{describePeak(metric, peak)}</span>
      <span className="flex items-center gap-1.5">
        {scale[0]}
        <span className="h-1.5 w-20 rounded-full" style={{ background: RAMP }} />
        {scale[1]}
      </span>
    </div>
  )
}

function describePeak(metric: HeatMetric, peak: number | null): string {
  if (metric === 'level') {
    if (peak == null) return 'No forecast for this hour'
    return peak === 0 ? 'All Low risk at this hour' : `Worst in the corridor: ${RISK_LEVELS[peak].label}`
  }
  const { unit, digits, none } = UNITS[metric]
  if (peak == null || peak === 0) return `${none} in the corridor at this hour`
  return `Peak ${metric} ${peak.toFixed(digits)} ${unit} at this hour`
}
