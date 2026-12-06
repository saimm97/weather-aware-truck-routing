import { RISK_LEVELS } from '@/lib/risk'

export function RiskLegend() {
  return (
    <ul className="flex flex-wrap gap-x-3 gap-y-1" aria-label="Risk legend">
      {RISK_LEVELS.map((l) => (
        <li key={l.label} className="flex items-center gap-1 text-[11px] text-muted-foreground">
          <span className="size-2 rounded-full" style={{ backgroundColor: l.color }} />
          {l.label}
        </li>
      ))}
    </ul>
  )
}
