import { RISK_LEVELS } from '@/lib/risk'
import { PAD, type ProfileScale } from './scale'

/** Dashed line and label for each risk level. */
export function ProfileGrid({ scale }: { scale: ProfileScale }) {
  return RISK_LEVELS.map((level, i) => (
    <g key={level.label}>
      <line
        x1={PAD.left}
        x2={PAD.left + scale.plotW}
        y1={scale.y(i)}
        y2={scale.y(i)}
        className="stroke-border"
        strokeDasharray="2 4"
      />
      <text
        x={PAD.left - 8}
        y={scale.y(i) + 3}
        textAnchor="end"
        className="fill-muted-foreground text-[10px]"
      >
        {level.label}
      </text>
    </g>
  ))
}
