import { useMutation } from '@tanstack/react-query'
import { useCallback, useState } from 'react'
import { type ApiError, api } from '@/api/client'
import { mapFieldErrors } from '@/api/errors'
import type { Place, PlanRequest, PlanResponse } from '@/api/types'
import { newDraft, sameTrip, validateDraft, type TripDraft } from '@/features/planner/trip'

/** Trip bar state, validation and the plan request. `onPlanned` runs after each new plan. */
export function useTripPlanner(onPlanned: (plan: PlanResponse) => void) {
  const [draft, setDraft] = useState<TripDraft>(newDraft)
  const [errors, setErrors] = useState<Record<string, string>>({})
  // The trip behind the plan on screen, to tell when the trip bar no longer matches it.
  const [plannedDraft, setPlannedDraft] = useState<TripDraft | null>(null)

  const mutation = useMutation<PlanResponse, ApiError, PlanRequest>({
    mutationFn: api.plan,
    onSuccess: onPlanned,
    onError: (error) => setErrors(mapFieldErrors(error)),
  })

  const { mutate } = mutation
  const submit = useCallback(
    (next: TripDraft) => {
      const result = validateDraft(next)
      setErrors(result.errors)
      if (result.request) mutate(result.request, { onSuccess: () => setPlannedDraft(next) })
    },
    [mutate],
  )
  // Stable while the draft is unchanged, so the memoised trip bar skips slider re-renders.
  const submitDraft = useCallback(() => submit(draft), [submit, draft])

  const runDemo = (origin: Place, destination: Place) => {
    const next = { ...draft, origin, destination }
    setDraft(next)
    submit(next)
  }

  const error = mutation.error
  // Errors tied to a field show under that field; anything else shows as a banner.
  const generalError = error && Object.keys(mapFieldErrors(error)).length === 0 ? error.message : null

  return {
    draft,
    setDraft,
    errors,
    submit: submitDraft,
    runDemo,
    plan: mutation.data,
    /** A plan is shown, but the trip bar has changed since it was made. */
    outdated: mutation.data != null && plannedDraft != null && !sameTrip(draft, plannedDraft),
    loading: mutation.isPending,
    generalError,
  }
}
