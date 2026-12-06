import { describe, expect, it } from 'vitest'
import type { Checkpoint, RouteOption } from '@/api/types'
import { etaTimes, timeAtMile, truckPositionAt, truckStatusLabel } from './position'

const cp = (index: number, lon: number, eta: string): Checkpoint => ({
  index,
  mile: index * 10,
  lat: 40,
  lon,
  eta,
  miles_covered: 10,
  level: 0,
  reasons: [],
  weather: null,
})

const route = {
  checkpoints: [cp(0, -100, '2026-12-05T00:00:00Z'), cp(1, -99, '2026-12-05T02:00:00Z')],
} as RouteOption

describe('truckPositionAt', () => {
  it('interpolates position and mile between checkpoints by time', () => {
    const p = truckPositionAt(route, Date.parse('2026-12-05T01:00:00Z'))
    expect(p.lon).toBeCloseTo(-99.5)
    expect(p.mile).toBeCloseTo(5)
    expect(p.state).toBe('driving')
  })
  it('clamps before departure and after arrival', () => {
    expect(truckPositionAt(route, Date.parse('2026-12-04T00:00:00Z')).state).toBe('before')
    expect(truckPositionAt(route, Date.parse('2026-12-06T00:00:00Z')).state).toBe('arrived')
  })
})

describe('timeAtMile', () => {
  it('interpolates the clock time at a mile', () => {
    expect(new Date(timeAtMile(route, 5)).toISOString()).toBe('2026-12-05T01:00:00.000Z')
    expect(new Date(timeAtMile(route, 50)).toISOString()).toBe('2026-12-05T02:00:00.000Z')
  })
})

describe('truckStatusLabel', () => {
  it('describes each truck state', () => {
    expect(truckStatusLabel({ lat: 0, lon: 0, mile: 412.4, state: 'driving' })).toBe('truck at mile 412')
    expect(truckStatusLabel({ lat: 0, lon: 0, mile: 0, state: 'before' })).toBe('before departure')
    expect(truckStatusLabel({ lat: 0, lon: 0, mile: 9, state: 'arrived' })).toBe('truck has arrived')
  })
})

describe('etaTimes', () => {
  it('parses each route once and reuses the result', () => {
    const first = etaTimes(route)
    expect(first).toEqual([Date.parse('2026-12-05T00:00:00Z'), Date.parse('2026-12-05T02:00:00Z')])
    expect(etaTimes(route)).toBe(first)
  })
})
