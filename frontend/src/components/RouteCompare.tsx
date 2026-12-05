import { Check } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { RouteOption } from '../api/types'
import { formatDuration, formatMiles } from '../lib/format'
import { riskInfo } from '../lib/risk'
import { RiskMixBar } from './RiskMixBar'

interface Props {
  routes: RouteOption[]
  selectedId: string | null
  onSelect: (id: string) => void
}

export function RouteCompare({ routes, selectedId, onSelect }: Props) {
  const ranked = [...routes].sort((a, b) => a.rank - b.rank)
  const fastest = Math.min(...routes.map((r) => r.trip_time_s))
  return (
    <div className="grid gap-2" role="radiogroup" aria-label="Route options">
      {ranked.map((route) => {
        const selected = route.id === selectedId
        const worst = riskInfo(route.summary.max_level)
        const slower = route.trip_time_s - fastest
        const riskMiles =
          route.summary.no_travel_miles + route.summary.severe_miles + route.summary.high_miles
        return (
          <button
            key={route.id}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onSelect(route.id)}
            className={cn(
              'grid gap-2 rounded-xl border bg-card p-3 text-left transition outline-none hover:border-primary/50 focus-visible:ring-[3px] focus-visible:ring-ring/50',
              selected && 'border-primary ring-1 ring-primary',
            )}
          >
            <div className="flex items-center gap-2.5">
              <span
                className={cn(
                  'flex size-7 items-center justify-center rounded-lg text-sm font-semibold',
                  selected ? 'bg-primary text-primary-foreground' : 'bg-muted text-foreground',
                )}
              >
                {route.id}
              </span>
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-1.5 text-sm font-medium">
                  {formatDuration(route.trip_time_s)}
                  <span className="font-normal text-muted-foreground">
                    · {formatMiles(route.distance_miles)}
                  </span>
                  {route.recommended && (
                    <span className="ml-auto rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">
                      Safest
                    </span>
                  )}
                </p>
                <p className="text-xs text-muted-foreground tabular-nums">
                  {slower > 60 ? `+${formatDuration(slower)} vs fastest` : 'Fastest'} ·{' '}
                  {Math.round(riskMiles)} mi High+ · worst{' '}
                  <span className={cn('font-medium', worst.text)}>{worst.label}</span>
                </p>
              </div>
              {selected && <Check className="size-4 text-primary" />}
            </div>
            <RiskMixBar summary={route.summary} />
          </button>
        )
      })}
    </div>
  )
}
