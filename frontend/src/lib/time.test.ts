import { describe, expect, it } from 'vitest'
import { DAY_MS, HOUR_MS, slotTime } from './time'

describe('time', () => {
  it('defines hour and day in milliseconds', () => {
    expect(HOUR_MS).toBe(3_600_000)
    expect(DAY_MS).toBe(86_400_000)
  })
  it('adds whole hours to the slot start', () => {
    expect(new Date(slotTime('2026-12-05T00:00:00Z', 3)).toISOString()).toBe('2026-12-05T03:00:00.000Z')
  })
})
