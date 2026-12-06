export const HOUR_MS = 3_600_000
export const DAY_MS = 24 * HOUR_MS

/** Clock time (ms) of a forecast slot `hour` hours after the heatmap start. */
export function slotTime(startIso: string, hour: number): number {
  return Date.parse(startIso) + hour * HOUR_MS
}
