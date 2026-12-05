import { describe, expect, it } from 'vitest'
import { newDraft, validateDraft } from './trip'

const chicago = { label: 'Chicago, IL', lat: 41.88, lon: -87.63 }
const denver = { label: 'Denver, CO', lat: 39.74, lon: -104.99 }

describe('validateDraft', () => {
  it('requires places chosen from the list', () => {
    const { errors, request } = validateDraft(newDraft())
    expect(errors.origin).toBeDefined()
    expect(errors.destination).toBeDefined()
    expect(request).toBeUndefined()
  })
  it('rejects loads outside 0-80,000 lb', () => {
    const draft = { ...newDraft(), origin: chicago, destination: denver, load: '90000' }
    expect(validateDraft(draft).errors.load).toBeDefined()
  })
  it('builds the API request with a UTC departure', () => {
    const draft = { ...newDraft(), origin: chicago, destination: denver, interval: 10 as const }
    const { request } = validateDraft(draft)
    expect(request?.interval_miles).toBe(10)
    expect(request?.departure_at.endsWith('Z')).toBe(true)
  })
})
