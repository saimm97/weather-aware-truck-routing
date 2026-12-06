import type { RouteOption } from '@/api/types'

export type TruckState = 'before' | 'driving' | 'arrived'

export interface TruckPosition {
  lat: number
  lon: number
  mile: number
  state: TruckState
}

export function truckPositionAt(route: RouteOption, time: number): TruckPosition {
  const cps = route.checkpoints
  const first = cps[0]
  const last = cps[cps.length - 1]
  if (time <= Date.parse(first.eta)) return { lat: first.lat, lon: first.lon, mile: 0, state: 'before' }
  if (time >= Date.parse(last.eta)) return { lat: last.lat, lon: last.lon, mile: last.mile, state: 'arrived' }
  for (let i = 1; i < cps.length; i++) {
    const b = Date.parse(cps[i].eta)
    if (time <= b) {
      const a = Date.parse(cps[i - 1].eta)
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
  if (mile <= 0) return Date.parse(cps[0].eta)
  for (let i = 1; i < cps.length; i++) {
    if (mile <= cps[i].mile) {
      const a = cps[i - 1]
      const b = cps[i]
      const f = b.mile === a.mile ? 0 : (mile - a.mile) / (b.mile - a.mile)
      return Date.parse(a.eta) + (Date.parse(b.eta) - Date.parse(a.eta)) * f
    }
  }
  return Date.parse(cps[cps.length - 1].eta)
}

/** Short status line for the dock, e.g. "truck at mile 412". */
export function truckStatusLabel(truck: TruckPosition): string {
  if (truck.state === 'driving') return `truck at mile ${Math.round(truck.mile)}`
  return truck.state === 'arrived' ? 'truck has arrived' : 'before departure'
}
