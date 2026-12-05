import { describe, expect, it } from 'vitest'
import { formatDuration, formatMiles, nextFullHour } from './format'

describe('format', () => {
  it('formats durations', () => {
    expect(formatDuration(45 * 60)).toBe('45m')
    expect(formatDuration(6 * 3600 + 5 * 60)).toBe('6h 05m')
  })
  it('formats miles', () => {
    expect(formatMiles(1234.4)).toBe('1,234 mi')
  })
  it('rounds up to the next full hour', () => {
    const d = nextFullHour(new Date(2026, 0, 1, 10, 20))
    expect(d.getHours()).toBe(11)
    expect(d.getMinutes()).toBe(0)
  })
})
