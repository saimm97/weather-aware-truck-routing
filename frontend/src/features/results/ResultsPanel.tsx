import { memo } from 'react'
import { Info, ListOrdered } from 'lucide-react'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import type { PlanResponse } from '@/api/types'
import { CheckpointTable } from './CheckpointTable'
import { DepartureAdvisor } from './DepartureAdvisor'
import { RecommendationHero } from './RecommendationHero'
import { RouteCompare } from './RouteCompare'

interface Props {
  plan: PlanResponse
  selectedId: string | null
  onSelect: (id: string) => void
  activeCheckpoint: number | null
  onActivateCheckpoint: (index: number | null) => void
}

/** Right-hand results. Memoised: moving the forecast slider does not re-render it. */
export const ResultsPanel = memo(function ResultsPanel({
  plan,
  selectedId,
  onSelect,
  activeCheckpoint,
  onActivateCheckpoint,
}: Props) {
  const best = plan.routes.find((r) => r.id === plan.recommendation.route_id)!
  const selected = plan.routes.find((r) => r.id === selectedId) ?? best
  return (
    <div className="grid gap-5 p-4 pt-3">
      <RecommendationHero plan={plan} route={best} />

      {plan.notices.map((n) => (
        <p
          key={n}
          className="flex items-start gap-2 rounded-lg bg-muted px-3 py-2 text-xs text-muted-foreground"
        >
          <Info className="mt-px size-3.5 shrink-0" /> {n}
        </p>
      ))}

      <section className="grid gap-2">
        <h3 className="text-sm font-semibold">Compare routes</h3>
        <RouteCompare routes={plan.routes} selectedId={selected.id} onSelect={onSelect} />
        <details className="text-xs text-muted-foreground">
          <summary className="flex cursor-pointer items-center gap-1.5 select-none">
            <ListOrdered className="size-3.5" /> How routes are ranked
          </summary>
          <ol className="mt-1 list-decimal pl-5">
            {plan.recommendation.criteria.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ol>
        </details>
      </section>

      <Tabs defaultValue="checkpoints">
        <TabsList className="w-full">
          <TabsTrigger value="checkpoints">Checkpoints · {selected.label}</TabsTrigger>
          <TabsTrigger value="departure">Best time to leave</TabsTrigger>
        </TabsList>
        <TabsContent value="checkpoints">
          <CheckpointTable
            route={selected}
            activeIndex={activeCheckpoint}
            onActivate={onActivateCheckpoint}
          />
        </TabsContent>
        <TabsContent value="departure">
          <DepartureAdvisor plan={plan} />
        </TabsContent>
      </Tabs>

      <p className="text-[11px] leading-relaxed text-muted-foreground">
        Routing © TomTom · Weather © Open-Meteo.com, backup MET Norway (CC BY 4.0) · Map © OpenFreeMap,
        OpenMapTiles, OpenStreetMap contributors
      </p>
    </div>
  )
})
