import { describe, expect, it } from 'vitest'
import type { Checkpoint } from '@/api/types'
import { mileTicks, nearestCheckpoint, niceStep, PAD, profileScale } from './scale'

describe('trip profile scale', () => {
  it('picks round axis steps', () => {
    expect(niceStep(1000, 5)).toBe(200)
    expect(niceStep(942, 8)).toBe(200)
    expect(niceStep(90, 4)).toBe(50)
  })
  it('ends the ticks on the route total without crowding it', () => {
    expect(mileTicks(942, 880)).toEqual([0, 200, 400, 600, 800, 942])
    expect(mileTicks(1010, 880)).toEqual([0, 200, 400, 600, 800, 1010])
  })
  it('maps miles and levels to pixels', () => {
    const s = profileScale(PAD.left + PAD.right + 100, 50)
    expect(s.x(0)).toBe(PAD.left)
    expect(s.x(25)).toBe(PAD.left + 50)
    expect(s.x(999)).toBe(PAD.left + 100)
    expect(s.y(4)).toBe(PAD.top)
  })
  it('finds the nearest checkpoint', () => {
    const cps = [0, 25, 50].map((mile) => ({ mile }) as Checkpoint)
    expect(nearestCheckpoint(cps, 30)).toBe(1)
    expect(nearestCheckpoint(cps, 49)).toBe(2)
  })
})
