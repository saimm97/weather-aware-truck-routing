import type { ExpressionSpecification } from 'maplibre-gl'
import type { RiskLevel, RouteOption } from '../api/types'

/** Risk colours tuned to read on both the light and the dark map. */
export const RISK_LEVELS: { label: string; color: string; text: string }[] = [
  { label: 'Low', color: '#16a34a', text: 'text-green-600 dark:text-green-400' },
  { label: 'Moderate', color: '#ca8a04', text: 'text-yellow-600 dark:text-yellow-400' },
  { label: 'High', color: '#ea580c', text: 'text-orange-600 dark:text-orange-400' },
  { label: 'Severe', color: '#dc2626', text: 'text-red-600 dark:text-red-400' },
  { label: 'No Travel', color: '#9333ea', text: 'text-purple-600 dark:text-purple-400' },
]

const UNKNOWN = { label: 'Unknown', color: '#94a3b8', text: 'text-muted-foreground' }

export function riskInfo(level: RiskLevel | number | null | undefined) {
  return level == null ? UNKNOWN : (RISK_LEVELS[level] ?? UNKNOWN)
}

export function riskGradient(route: RouteOption): ExpressionSpecification {
  const cps = route.checkpoints
  const total = route.distance_miles || 1
  const expr: unknown[] = ['step', ['line-progress'], riskInfo(cps[0]?.level).color]
  let last = 0
  for (let i = 1; i < cps.length; i++) {
    const stop = Math.min(1, (cps[i - 1].mile + cps[i].mile) / 2 / total)
    if (stop <= last) continue
    expr.push(stop, riskInfo(cps[i].level).color)
    last = stop
  }
  return expr as ExpressionSpecification
}
