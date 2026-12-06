import type { Checkpoint } from '@/api/types'

export const HEIGHT = 132
export const PAD = { top: 10, right: 16, bottom: 34, left: 68 }
const RISK_STEPS = 5 // Low .. No Travel

export interface ProfileScale {
  plotW: number
  plotH: number
  /** Pixel x for a mile from the origin, clamped to the route. */
  x: (mile: number) => number
  /** Pixel y for the top of a risk level's bar. */
  y: (level: number) => number
}

export function profileScale(width: number, totalMiles: number): ProfileScale {
  const plotW = Math.max(0, width - PAD.left - PAD.right)
  const plotH = HEIGHT - PAD.top - PAD.bottom
  return {
    plotW,
    plotH,
    x: (mile) => PAD.left + (Math.min(Math.max(mile, 0), totalMiles) / totalMiles) * plotW,
    y: (level) => PAD.top + plotH - ((level + 1) / RISK_STEPS) * plotH,
  }
}

/** Round axis step (1, 2 or 5 times a power of ten) giving about `targetTicks` ticks. */
export function niceStep(total: number, targetTicks: number): number {
  const raw = total / targetTicks
  const pow = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 5, 10].map((m) => m * pow).find((s) => s >= raw)
  return step ?? raw
}

/** Mile ticks every ~110 px, always ending on the route's total. */
export function mileTicks(totalMiles: number, plotW: number): number[] {
  const step = niceStep(totalMiles, Math.max(2, Math.floor(plotW / 110)))
  const out: number[] = []
  for (let m = 0; m < totalMiles - step * 0.6; m += step) out.push(m)
  out.push(totalMiles)
  return out
}

/** Index of the checkpoint closest to `mile`. */
export function nearestCheckpoint(checkpoints: Checkpoint[], mile: number): number {
  let best = 0
  checkpoints.forEach((cp, i) => {
    if (Math.abs(cp.mile - mile) < Math.abs(checkpoints[best].mile - mile)) best = i
  })
  return best
}
