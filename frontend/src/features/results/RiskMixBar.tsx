import type { RouteSummary } from '@/api/types'
import { RISK_LEVELS } from '@/lib/risk'
import { cn } from '@/lib/utils'

const KEYS: (keyof RouteSummary)[] = [
  'low_miles',
  'moderate_miles',
  'high_miles',
  'severe_miles',
  'no_travel_miles',
]

export function RiskMixBar({ summary, className }: { summary: RouteSummary; className?: string }) {
  const values = KEYS.map((k) => Number(summary[k]))
  const total = values.reduce((a, b) => a + b, 0) || 1
  return (
    <div
      className={cn('flex h-1.5 w-full overflow-hidden rounded-full bg-muted', className)}
      role="img"
      aria-label={RISK_LEVELS.map((l, i) => `${l.label} ${Math.round(values[i])} mi`).join(', ')}
    >
      {values.map((v, i) =>
        v > 0 ? (
          <div key={i} style={{ width: `${(v / total) * 100}%`, backgroundColor: RISK_LEVELS[i].color }} />
        ) : null,
      )}
    </div>
  )
}
