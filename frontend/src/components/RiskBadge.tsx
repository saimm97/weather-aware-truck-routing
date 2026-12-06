import type { RiskLevel } from '@/api/types'
import { riskInfo } from '@/lib/risk'
import { cn } from '@/lib/utils'

/** Coloured pill with the risk label, e.g. "Severe". */
export function RiskBadge({ level, className }: { level: RiskLevel | null; className?: string }) {
  const info = riskInfo(level)
  return (
    <span
      className={cn(
        'inline-block rounded-full px-1.5 py-0.5 text-[10px] font-semibold text-white',
        className,
      )}
      style={{ backgroundColor: info.color }}
    >
      {info.label}
    </span>
  )
}
