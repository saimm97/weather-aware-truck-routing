import { AlertTriangle, ShieldCheck } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { PlanResponse, RouteOption } from '../api/types'
import { formatDateTime, formatDuration, formatMiles } from '../lib/format'
import { riskInfo } from '../lib/risk'
import { RiskMixBar } from './RiskMixBar'

/** The answer first: which route to take, why, and its headline numbers. */
export function RecommendationHero({ plan, route }: { plan: PlanResponse; route: RouteOption }) {
  const rec = plan.recommendation
  const caution = rec.warnings.length > 0
  const s = route.summary
  const stats = [
    { label: 'No Travel', value: s.no_travel_miles, level: 4 },
    { label: 'Severe', value: s.severe_miles, level: 3 },
    { label: 'High', value: s.high_miles, level: 2 },
  ]
  return (
    <section aria-live="polite" className="rounded-2xl bg-primary p-4 text-primary-foreground shadow-sm">
      <p className="flex items-center gap-1.5 text-xs font-medium tracking-wide uppercase opacity-80">
        <ShieldCheck className="size-3.5" /> Recommended
      </p>
      <div className="mt-1 flex items-baseline justify-between gap-2">
        <h2 className="text-2xl font-semibold">{route.label}</h2>
        <span className="text-sm opacity-90 tabular-nums">{formatDuration(route.trip_time_s)}</span>
      </div>
      <p className="text-sm opacity-80 tabular-nums">
        {formatMiles(route.distance_miles)} · arrives {formatDateTime(route.arrival_at)}
      </p>
      <dl className="mt-3 grid grid-cols-3 gap-2">
        {stats.map((stat) => (
          <div key={stat.label} className="rounded-lg bg-white/12 px-2 py-1.5">
            <dt className="text-[10px] tracking-wide uppercase opacity-80">{stat.label}</dt>
            <dd className="flex items-center gap-1.5 text-sm font-semibold tabular-nums">
              {stat.value > 0 && (
                <span
                  className="size-2 rounded-full"
                  style={{ backgroundColor: riskInfo(stat.level).color }}
                />
              )}
              {Math.round(stat.value)} mi
            </dd>
          </div>
        ))}
      </dl>
      <RiskMixBar summary={s} className="mt-3 bg-white/20" />
      <ul className="mt-3 grid gap-0.5 text-xs opacity-90">
        {rec.reasons.map((r) => (
          <li key={r}>• {r}</li>
        ))}
      </ul>
      {rec.warnings.map((w) => (
        <p
          key={w}
          className={cn(
            'mt-3 flex items-start gap-2 rounded-lg bg-amber-400 px-2.5 py-2 text-xs font-medium text-amber-950',
            !caution && 'hidden',
          )}
        >
          <AlertTriangle className="mt-px size-3.5 shrink-0" /> {w}
        </p>
      ))}
    </section>
  )
}
