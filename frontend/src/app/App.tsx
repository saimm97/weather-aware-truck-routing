import { useMutation } from '@tanstack/react-query'
import { AlertCircle, Moon, Sun, Truck } from 'lucide-react'
import { useCallback, useState } from 'react'
import { Button } from '@/components/ui/button'
import { TooltipProvider } from '@/components/ui/tooltip'
import { ApiError, api } from '@/api/client'
import type { Place, PlanRequest, PlanResponse } from '@/api/types'
import { EmptyState } from '@/features/planner/EmptyState'
import { LoadingOverlay } from '@/components/LoadingOverlay'
import { MapView, type CheckpointRef } from '@/features/map/MapView'
import { PlannerBar } from '@/features/planner/PlannerBar'
import { ResultsPanel } from '@/features/results/ResultsPanel'
import { ServerStatus } from '@/components/ServerStatus'
import { TimelineDock } from '@/features/timeline/TimelineDock'
import { useTheme } from '@/hooks/useTheme'
import type { HeatMetric } from '@/lib/heatmap'
import { newDraft, validateDraft, type TripDraft } from '@/features/planner/trip'

const SERVER_FIELDS: Record<string, keyof TripDraft> = {
  origin: 'origin',
  destination: 'destination',
  departure_at: 'departure',
  load_weight_lb: 'load',
  interval_miles: 'interval',
}

const MAP_PADDING = { top: 50, bottom: 290, left: 50, right: 50 }

function serverErrors(error: ApiError | null): Record<string, string> {
  const out: Record<string, string> = {}
  for (const [key, value] of Object.entries(error?.fields ?? {})) {
    const field = SERVER_FIELDS[key]
    if (field) out[field] = Array.isArray(value) ? String(value[0]) : String(value)
  }
  return out
}

export default function App() {
  const [theme, toggleTheme] = useTheme()
  const [draft, setDraft] = useState<TripDraft>(newDraft)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [selectedRouteId, setSelectedRouteId] = useState<string | null>(null)
  const [hour, setHour] = useState(0)
  const [metric, setMetric] = useState<HeatMetric>('level')
  const [showHeatmap, setShowHeatmap] = useState(true)
  const [focus, setFocus] = useState<CheckpointRef | null>(null)

  const planMutation = useMutation<PlanResponse, ApiError, PlanRequest>({
    mutationFn: api.plan,
    onSuccess: (plan) => {
      setSelectedRouteId(plan.recommendation.route_id)
      setHour(0)
      setFocus(null)
    },
    onError: (error) => setErrors(serverErrors(error)),
  })
  const plan = planMutation.data
  const error = planMutation.error
  const selectedRoute = plan?.routes.find((r) => r.id === selectedRouteId)
  const onHourChange = useCallback((h: number) => setHour(h), [])

  const submit = (next: TripDraft) => {
    const result = validateDraft(next)
    setErrors(result.errors)
    if (result.request) planMutation.mutate(result.request)
  }
  const runDemo = (origin: Place, destination: Place) => {
    const next = { ...draft, origin, destination }
    setDraft(next)
    submit(next)
  }
  const focusCheckpoint = (index: number | null) =>
    setFocus(index == null || !selectedRoute ? null : { routeId: selectedRoute.id, index })

  const generalError = error && Object.keys(serverErrors(error)).length === 0 ? error.message : null

  return (
    <TooltipProvider delayDuration={150}>
      <div className="flex h-full flex-col bg-background">
        <ServerStatus />
        <header className="z-10 border-b bg-card px-4 py-3 shadow-sm">
          <div className="flex flex-wrap items-start gap-x-6 gap-y-3 xl:flex-nowrap xl:items-center">
            <div className="flex items-center gap-2.5 xl:w-52 xl:shrink-0">
              <div className="flex size-9 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
                <Truck className="size-5" />
              </div>
              <div className="leading-tight">
                <p className="text-sm font-semibold">Weather-Aware Routing</p>
                <p className="text-[11px] text-muted-foreground">Safest truck route by forecast</p>
              </div>
              <Button
                variant="ghost"
                size="icon"
                className="ml-auto xl:hidden"
                onClick={toggleTheme}
                aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              >
                {theme === 'dark' ? <Sun /> : <Moon />}
              </Button>
            </div>
            <div className="w-full min-w-0 xl:flex-1">
              <PlannerBar
                draft={draft}
                onChange={setDraft}
                onSubmit={() => submit(draft)}
                loading={planMutation.isPending}
                errors={errors}
              />
            </div>
            <Button
              variant="ghost"
              size="icon"
              className="hidden xl:inline-flex"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            >
              {theme === 'dark' ? <Sun /> : <Moon />}
            </Button>
          </div>
        </header>

        <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
          <main className="relative min-h-[65vh] flex-1">
            <MapView
              plan={plan}
              selectedRouteId={selectedRouteId}
              onSelectRoute={setSelectedRouteId}
              hour={hour}
              metric={metric}
              showHeatmap={showHeatmap}
              focusCheckpoint={focus}
              theme={theme}
              fitPadding={MAP_PADDING}
            />

            {!plan && !planMutation.isPending && <EmptyState onDemo={runDemo} />}
            {planMutation.isPending && <LoadingOverlay />}

            {generalError && (
              <div
                role="alert"
                className="absolute top-3 left-1/2 flex w-[min(520px,calc(100%-1.5rem))] -translate-x-1/2 items-start gap-2 rounded-xl border border-destructive/40 bg-card p-3 text-sm text-destructive shadow-lg"
              >
                <AlertCircle className="mt-0.5 size-4 shrink-0" /> {generalError}
              </div>
            )}

            {plan && selectedRoute && (
              <div className="absolute right-3 bottom-8 left-3">
                <TimelineDock
                  route={selectedRoute}
                  start={plan.heatmap.start}
                  hours={plan.heatmap.hours}
                  hour={hour}
                  onHourChange={onHourChange}
                  metric={metric}
                  onMetricChange={setMetric}
                  heatmapVisible={showHeatmap}
                  onHeatmapVisibleChange={setShowHeatmap}
                  onHoverCheckpoint={focusCheckpoint}
                />
              </div>
            )}
          </main>

          {plan && (
            <aside
              aria-label="Trip results"
              className="w-full shrink-0 overflow-y-auto border-t bg-card lg:w-[420px] lg:border-t-0 lg:border-l"
            >
              <ResultsPanel
                plan={plan}
                selectedId={selectedRouteId}
                onSelect={setSelectedRouteId}
                activeCheckpoint={focus?.routeId === selectedRouteId ? (focus?.index ?? null) : null}
                onActivateCheckpoint={focusCheckpoint}
              />
            </aside>
          )}
        </div>
      </div>
    </TooltipProvider>
  )
}
