import type { Checkpoint } from '@/api/types'
import { riskInfo } from '@/lib/risk'
import { PAD, type ProfileScale } from './scale'

interface Props {
  checkpoints: Checkpoint[]
  scale: ProfileScale
  hovered: number | null
}

/** One bar per checkpoint, as wide as the stretch of road it stands for and as tall as its risk. */
export function ProfileBars({ checkpoints, scale, hovered }: Props) {
  const last = checkpoints.length - 1
  return checkpoints.map((cp, i) => {
    const half = cp.miles_covered / 2
    const left = scale.x(cp.mile - (i === 0 ? 0 : half))
    const right = scale.x(cp.mile + (i === last ? 0 : half))
    const top = scale.y(cp.level ?? 0)
    return (
      <rect
        key={cp.index}
        x={left}
        width={Math.max(1, right - left - 0.5)}
        y={top}
        height={PAD.top + scale.plotH - top}
        fill={riskInfo(cp.level).color}
        opacity={hovered == null || hovered === i ? 0.9 : 0.45}
        rx={1}
      />
    )
  })
}
