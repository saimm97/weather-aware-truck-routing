import { useState } from 'react'
import { PanelRightClose, PanelRightOpen } from 'lucide-react'
import { LoadingOverlay } from '@/components/LoadingOverlay'
import { ServerStatus } from '@/components/ServerStatus'
import { Button } from '@/components/ui/button'
import { TooltipProvider } from '@/components/ui/tooltip'
import { MapView } from '@/features/map/MapView'
import { EmptyState } from '@/features/planner/EmptyState'
import { PlannerBar } from '@/features/planner/PlannerBar'
import { ResultsPanel } from '@/features/results/ResultsPanel'
import { TimelineDock } from '@/features/timeline/TimelineDock'
import { useTheme } from '@/hooks/useTheme'
import { AppHeader } from './AppHeader'
import { ErrorBanner } from './ErrorBanner'
import { OutdatedBanner } from './OutdatedBanner'
import { usePlanView } from './usePlanView'
import { useTripPlanner } from './useTripPlanner'

/** Room taken by the timeline dock, so routes are framed in the visible part of the map. */
const MAP_PADDING = { top: 50, bottom: 290, left: 50, right: 50 }

export default function App() {
  const [theme, toggleTheme] = useTheme()
  const view = usePlanView()
  const trip = useTripPlanner(view.resetFor)
  const { plan } = trip
  const selectedRoute = plan?.routes.find((r) => r.id === view.selectedRouteId)
  const [panelOpen, setPanelOpen] = useState(true)

  return (
    <TooltipProvider delayDuration={150}>
      <div className="flex h-full flex-col bg-background">
        <ServerStatus />
        <AppHeader theme={theme} onToggleTheme={toggleTheme}>
          <PlannerBar
            draft={trip.draft}
            onChange={trip.setDraft}
            onSubmit={trip.submit}
            loading={trip.loading}
            errors={trip.errors}
            outdated={trip.outdated}
          />
        </AppHeader>

        <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
          <main className="relative min-h-[65vh] flex-1">
            <MapView
              plan={plan}
              selectedRouteId={view.selectedRouteId}
              onSelectRoute={view.setSelectedRouteId}
              hour={view.hour}
              metric={view.metric}
              showHeatmap={view.showHeatmap}
              focusCheckpoint={view.focus}
              theme={theme}
              fitPadding={MAP_PADDING}
            />

            {!plan && !trip.loading && <EmptyState onDemo={trip.runDemo} />}
            {trip.loading && <LoadingOverlay />}
            {trip.generalError && <ErrorBanner message={trip.generalError} />}
            {trip.outdated && !trip.loading && !trip.generalError && (
              <OutdatedBanner onUpdate={trip.submit} />
            )}

            {plan && !panelOpen && (
              <Button
                variant="outline"
                size="sm"
                className="absolute top-3 right-14 hidden shadow-md lg:inline-flex"
                onClick={() => setPanelOpen(true)}
              >
                <PanelRightOpen /> Show results
              </Button>
            )}

            {plan && selectedRoute && (
              <div className="absolute right-3 bottom-8 left-3">
                <TimelineDock
                  route={selectedRoute}
                  heatmap={plan.heatmap}
                  hour={view.hour}
                  onHourChange={view.onHourChange}
                  metric={view.metric}
                  onMetricChange={view.setMetric}
                  heatmapVisible={view.showHeatmap}
                  onHeatmapVisibleChange={view.setShowHeatmap}
                  onHoverCheckpoint={view.focusCheckpoint}
                />
              </div>
            )}
          </main>

          {plan && panelOpen && (
            <aside
              aria-label="Trip results"
              className="w-full shrink-0 overflow-y-auto border-t bg-card lg:w-[440px] lg:border-t-0 lg:border-l xl:w-[500px] 2xl:w-[580px]"
            >
              <div className="flex items-center justify-between px-4 pt-3">
                <h2 className="text-sm font-semibold">Trip results</h2>
                <Button
                  variant="ghost"
                  size="sm"
                  className="hidden h-7 text-muted-foreground lg:inline-flex"
                  onClick={() => setPanelOpen(false)}
                >
                  <PanelRightClose /> Hide
                </Button>
              </div>
              <ResultsPanel
                plan={plan}
                selectedId={view.selectedRouteId}
                onSelect={view.setSelectedRouteId}
                activeCheckpoint={
                  view.focus?.routeId === view.selectedRouteId ? (view.focus?.index ?? null) : null
                }
                onActivateCheckpoint={view.focusCheckpoint}
              />
            </aside>
          )}
        </div>
      </div>
    </TooltipProvider>
  )
}
