import { cn } from '@/lib/utils'
import type { RouteOption } from '../api/types'
import { formatDateTime } from '../lib/format'
import { riskInfo } from '../lib/risk'

interface Props {
  route: RouteOption
  activeIndex: number | null
  onActivate: (index: number | null) => void
}

export function CheckpointTable({ route, activeIndex, onActivate }: Props) {
  return (
    <div className="overflow-hidden rounded-xl border">
      <table className="w-full text-xs tabular-nums">
        <thead className="sticky top-0 bg-muted text-[10px] tracking-wide text-muted-foreground uppercase">
          <tr>
            <th className="px-2.5 py-2 text-left font-medium">Mile</th>
            <th className="px-2 py-2 text-left font-medium">ETA</th>
            <th className="px-2 py-2 text-right font-medium">Wind</th>
            <th className="px-2 py-2 text-right font-medium">Rain</th>
            <th className="px-2 py-2 text-right font-medium">Snow</th>
            <th className="px-2.5 py-2 text-right font-medium">Risk</th>
          </tr>
        </thead>
        <tbody onMouseLeave={() => onActivate(null)}>
          {route.checkpoints.map((cp) => {
            const info = riskInfo(cp.level)
            return (
              <tr
                key={cp.index}
                onMouseEnter={() => onActivate(cp.index)}
                onClick={() => onActivate(cp.index)}
                className={cn(
                  'cursor-pointer border-t transition-colors hover:bg-accent/60',
                  activeIndex === cp.index && 'bg-accent',
                )}
                title={cp.reasons.join(' · ') || 'No weather risk'}
              >
                <td className="px-2.5 py-1.5 font-medium">{Math.round(cp.mile)}</td>
                <td className="px-2 py-1.5 text-muted-foreground">{formatDateTime(cp.eta)}</td>
                <td className="px-2 py-1.5 text-right">
                  {cp.weather ? `${Math.round(cp.weather.wind_mph)} mph` : '-'}
                </td>
                <td className="px-2 py-1.5 text-right">
                  {cp.weather ? cp.weather.rain_in_hr.toFixed(2) : '-'}
                </td>
                <td className="px-2 py-1.5 text-right">
                  {cp.weather ? cp.weather.snow_in_hr.toFixed(1) : '-'}
                </td>
                <td className="px-2.5 py-1.5 text-right">
                  <span
                    className="inline-block rounded-full px-1.5 py-0.5 text-[10px] font-semibold text-white"
                    style={{ backgroundColor: info.color }}
                  >
                    {info.label}
                  </span>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
