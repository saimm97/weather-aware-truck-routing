import { useMemo, useState } from 'react'
import type { RouteOption } from '../api/types'
import { useElementWidth } from '../hooks/useElementWidth'
import { formatDateTime } from '../lib/format'
import { timeAtMile } from '../lib/position'
import { RISK_LEVELS, riskInfo } from '../lib/risk'

interface Props {
  route: RouteOption
  truckMile: number | null
  onHover: (index: number | null) => void
}

const HEIGHT = 132
const PAD = { top: 10, right: 16, bottom: 34, left: 68 }

function niceStep(total: number, targetTicks: number): number {
  const raw = total / targetTicks
  const pow = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 5, 10].map((m) => m * pow).find((s) => s >= raw)
  return step ?? raw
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
  const plotW = Math.max(0, width - PAD.left - PAD.right)
  const plotH = HEIGHT - PAD.top - PAD.bottom
  const x = (mile: number) => PAD.left + (Math.min(Math.max(mile, 0), total) / total) * plotW
  const y = (level: number) => PAD.top + plotH - ((level + 1) / 5) * plotH

  const ticks = useMemo(() => {
    const step = niceStep(total, Math.max(2, Math.floor(plotW / 110)))
    const out: number[] = []
    for (let m = 0; m < total - step * 0.6; m += step) out.push(m)
    out.push(total)
    return out
  }, [total, plotW])

  const pick = (clientX: number, rect: DOMRect) => {
    const mile = ((clientX - rect.left - PAD.left) / plotW) * total
    let best = 0
    route.checkpoints.forEach((cp, i) => {
      if (Math.abs(cp.mile - mile) < Math.abs(route.checkpoints[best].mile - mile)) best = i
    })
    return best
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
            const i = pick(e.clientX, e.currentTarget.getBoundingClientRect())
            setHovered(i)
            onHover(i)
          }}
          onMouseLeave={() => {
            setHovered(null)
            onHover(null)
          }}
        >
          {RISK_LEVELS.map((level, i) => (
            <g key={level.label}>
              <line
                x1={PAD.left}
                x2={PAD.left + plotW}
                y1={y(i)}
                y2={y(i)}
                className="stroke-border"
                strokeDasharray="2 4"
              />
              <text
                x={PAD.left - 8}
                y={y(i) + 3}
                textAnchor="end"
                className="fill-muted-foreground text-[10px]"
              >
                {level.label}
              </text>
            </g>
          ))}

          {route.checkpoints.map((cp, i) => {
            const half = cp.miles_covered / 2
            const left = x(cp.mile - (i === 0 ? 0 : half))
            const right = x(cp.mile + (i === route.checkpoints.length - 1 ? 0 : half))
            const level = cp.level ?? 0
            return (
              <rect
                key={cp.index}
                x={left}
                width={Math.max(1, right - left - 0.5)}
                y={y(level)}
                height={PAD.top + plotH - y(level)}
                fill={riskInfo(cp.level).color}
                opacity={hovered == null || hovered === i ? 0.9 : 0.45}
                rx={1}
              />
            )
          })}

          {ticks.map((m, i) => {
            const anchor = i === 0 ? 'start' : i === ticks.length - 1 ? 'end' : 'middle'
            return (
              <g key={m} transform={`translate(${x(m)},${PAD.top + plotH})`}>
                <line y2={4} className="stroke-muted-foreground/50" />
                <text y={15} textAnchor={anchor} className="fill-foreground text-[10px] tabular-nums">
                  {Math.round(m)} mi
                </text>
                <text y={27} textAnchor={anchor} className="fill-muted-foreground text-[10px]">
                  {formatDateTime(new Date(timeAtMile(route, m)))}
                </text>
              </g>
            )
          })}

          {truckMile != null && (
            <g transform={`translate(${x(truckMile)},0)`}>
              <line y1={PAD.top - 4} y2={PAD.top + plotH} className="stroke-foreground" strokeWidth={1.5} />
              <circle cy={PAD.top - 4} r={3.5} className="fill-foreground" />
            </g>
          )}
        </svg>
      )}
      {hoveredCp && (
        <div className="pointer-events-none absolute top-0 right-2 rounded-md border bg-popover px-2 py-1 text-[11px] text-popover-foreground shadow-sm tabular-nums">
          Mile {Math.round(hoveredCp.mile)} ·{' '}
          <span style={{ color: riskInfo(hoveredCp.level).color }} className="font-semibold">
            {riskInfo(hoveredCp.level).label}
          </span>{' '}
          · {formatDateTime(hoveredCp.eta)}
          {hoveredCp.weather && <> · wind {Math.round(hoveredCp.weather.wind_mph)} mph</>}
        </div>
      )}
    </div>
  )
}
