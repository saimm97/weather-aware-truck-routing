import type { RouteOption } from '@/api/types'

export type TruckState = 'before' | 'driving' | 'arrived'

export interface TruckPosition {
  lat: number
  lon: number
  mile: number
  state: TruckState
}

// Checkpoint ETAs as epoch ms, parsed once per route object (the slider asks many times a second).
const etaCache = new WeakMap<RouteOption, number[]>()

export function etaTimes(route: RouteOption): number[] {
  let times = etaCache.get(route)
  if (!times) {
    times = route.checkpoints.map((cp) => Date.parse(cp.eta))
    etaCache.set(route, times)
  }
  return times
}

export function truckPositionAt(route: RouteOption, time: number): TruckPosition {
  const cps = route.checkpoints
  const etas = etaTimes(route)
  const first = cps[0]
  const last = cps[cps.length - 1]
  if (time <= etas[0]) return { lat: first.lat, lon: first.lon, mile: 0, state: 'before' }
  if (time >= etas[etas.length - 1])
    return { lat: last.lat, lon: last.lon, mile: last.mile, state: 'arrived' }
  for (let i = 1; i < cps.length; i++) {
    const b = etas[i]
    if (time <= b) {
      const a = etas[i - 1]
      const f = b === a ? 0 : (time - a) / (b - a)
      const lerp = (x: number, y: number) => x + (y - x) * f
      return {
        lat: lerp(cps[i - 1].lat, cps[i].lat),
        lon: lerp(cps[i - 1].lon, cps[i].lon),
        mile: lerp(cps[i - 1].mile, cps[i].mile),
        state: 'driving',
      }
    }
  }
  return { lat: last.lat, lon: last.lon, mile: last.mile, state: 'arrived' }
}

export function timeAtMile(route: RouteOption, mile: number): number {
  const cps = route.checkpoints
  const etas = etaTimes(route)
  if (mile <= 0) return etas[0]
  for (let i = 1; i < cps.length; i++) {
    if (mile <= cps[i].mile) {
      const a = cps[i - 1]
      const b = cps[i]
      const f = b.mile === a.mile ? 0 : (mile - a.mile) / (b.mile - a.mile)
      return etas[i - 1] + (etas[i] - etas[i - 1]) * f
    }
  }
  return etas[etas.length - 1]
}

/** Short status line for the dock, e.g. "truck at mile 412". */
export function truckStatusLabel(truck: TruckPosition): string {
  if (truck.state === 'driving') return `truck at mile ${Math.round(truck.mile)}`
  return truck.state === 'arrived' ? 'truck has arrived' : 'before departure'
}
