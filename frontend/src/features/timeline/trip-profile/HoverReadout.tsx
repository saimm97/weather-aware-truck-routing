import type { Checkpoint } from '@/api/types'
import { formatDateTime } from '@/lib/format'
import { riskInfo } from '@/lib/risk'

/** Small label in the corner with the hovered checkpoint's mile, risk, ETA and wind. */
export function HoverReadout({ checkpoint: cp }: { checkpoint: Checkpoint }) {
  const info = riskInfo(cp.level)
  return (
    <div className="pointer-events-none absolute top-0 right-2 rounded-md border bg-popover px-2 py-1 text-[11px] text-popover-foreground shadow-sm tabular-nums">
      Mile {Math.round(cp.mile)} ·{' '}
      <span style={{ color: info.color }} className="font-semibold">
        {info.label}
      </span>{' '}
      · {formatDateTime(cp.eta)}
      {cp.weather && <> · wind {Math.round(cp.weather.wind_mph)} mph</>}
    </div>
  )
}
