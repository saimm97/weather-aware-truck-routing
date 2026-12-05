import { CloudSun, Route, ShieldCheck, Truck } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { Place } from '../api/types'
import { DEMO_TRIPS } from '../lib/demoTrips'

const STEPS = [
  { icon: Route, title: '3 truck routes', text: 'Truck-legal options from TomTom for your load.' },
  { icon: CloudSun, title: 'Weather at your ETA', text: 'Forecast checked every 10, 25 or 50 miles.' },
  { icon: ShieldCheck, title: 'Safest pick, explained', text: 'Ranked by risk miles, then travel time.' },
]

export function EmptyState({ onDemo }: { onDemo: (origin: Place, destination: Place) => void }) {
  return (
    <div className="pointer-events-none absolute inset-0 flex items-start justify-center overflow-y-auto p-4 sm:items-center">
      <div className="pointer-events-auto w-full max-w-xl rounded-2xl border bg-card/95 p-6 text-card-foreground shadow-xl backdrop-blur">
        <div className="flex items-center gap-3">
          <div className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Truck className="size-5" />
          </div>
          <div>
            <h2 className="text-lg font-semibold">Plan a weather-safe truck route</h2>
            <p className="text-sm text-muted-foreground">Enter a trip above, or try an example.</p>
          </div>
        </div>
        <ol className="mt-5 grid gap-3 sm:grid-cols-3">
          {STEPS.map(({ icon: Icon, title, text }, i) => (
            <li key={title} className="rounded-xl bg-muted/60 p-3">
              <div className="flex items-center gap-2 text-sm font-medium">
                <span className="flex size-5 items-center justify-center rounded-full bg-primary text-[11px] text-primary-foreground">
                  {i + 1}
                </span>
                <Icon className="size-4 text-primary" />
              </div>
              <p className="mt-2 text-sm font-medium">{title}</p>
              <p className="text-xs text-muted-foreground">{text}</p>
            </li>
          ))}
        </ol>
        <div className="mt-5 flex flex-wrap gap-2">
          {DEMO_TRIPS.map((trip) => (
            <Button
              key={trip.name}
              variant="outline"
              size="sm"
              onClick={() => onDemo(trip.origin, trip.destination)}
            >
              {trip.name}
            </Button>
          ))}
        </div>
      </div>
    </div>
  )
}
