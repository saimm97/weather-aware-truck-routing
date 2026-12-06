import { describe, expect, it } from 'vitest'
import { ApiError } from './client'
import { mapFieldErrors } from './errors'

describe('mapFieldErrors', () => {
  it('maps API field names to trip bar fields and keeps the first message', () => {
    const error = new ApiError('Invalid', 'invalid_request', 400, {
      load_weight_lb: ['Too heavy.', 'Second message.'],
      departure_at: 'In the past.',
    })
    expect(mapFieldErrors(error)).toEqual({ load: 'Too heavy.', departure: 'In the past.' })
  })
  it('drops unknown fields and handles no error', () => {
    expect(mapFieldErrors(new ApiError('x', 'y', 400, { non_field_errors: ['x'] }))).toEqual({})
    expect(mapFieldErrors(null)).toEqual({})
  })
})
