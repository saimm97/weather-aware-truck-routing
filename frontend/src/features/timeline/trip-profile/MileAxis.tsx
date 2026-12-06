import type { RouteOption } from '@/api/types'
import { formatDateTime } from '@/lib/format'
import { timeAtMile } from '@/lib/position'
import { PAD, type ProfileScale } from './scale'

interface Props {
  route: RouteOption
  ticks: number[]
  scale: ProfileScale
}

/** Miles from the origin, with the clock time the truck passes each tick. */
export function MileAxis({ route, ticks, scale }: Props) {
  return ticks.map((m, i) => {
    const anchor = i === 0 ? 'start' : i === ticks.length - 1 ? 'end' : 'middle'
    return (
      <g key={m} transform={`translate(${scale.x(m)},${PAD.top + scale.plotH})`}>
        <line y2={4} className="stroke-muted-foreground/50" />
        <text y={15} textAnchor={anchor} className="fill-foreground text-[10px] tabular-nums">
          {Math.round(m)} mi
        </text>
        <text y={27} textAnchor={anchor} className="fill-muted-foreground text-[10px]">
          {formatDateTime(new Date(timeAtMile(route, m)))}
        </text>
      </g>
    )
  })
}
