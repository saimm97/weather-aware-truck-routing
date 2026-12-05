import { ArrowUpDown, CalendarClock, Flag, Info, Loader2, MapPin, Route, Weight } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import type { IntervalMiles, Place, PlanRequest } from '../api/types'
import { DEMO_TRIPS } from '../lib/demoTrips'
import { nextFullHour, toLocalInputValue } from '../lib/format'
import { PlaceInput } from './PlaceInput'

interface Props {
  onSubmit: (request: PlanRequest) => void
  loading: boolean
  serverFieldErrors?: Record<string, unknown>
}

const INTERVALS: IntervalMiles[] = [10, 25, 50]
const MAX_DAYS_AHEAD = 7
const DAY_MS = 86_400_000

function firstError(value: unknown): string | undefined {
  if (Array.isArray(value)) return String(value[0])
  if (value && typeof value === 'object') return firstError(Object.values(value)[0])
  return value ? String(value) : undefined
}

export function TripForm({ onSubmit, loading, serverFieldErrors }: Props) {
  const [origin, setOrigin] = useState<Place | null>(null)
  const [destination, setDestination] = useState<Place | null>(null)
  const [departure, setDeparture] = useState(() => toLocalInputValue(nextFullHour()))
  const [load, setLoad] = useState('38000')
  const [interval, setIntervalMiles] = useState<IntervalMiles>(25)
  const [hos, setHos] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  // Captured once per mount so render stays pure; submit() re-checks against the real clock.
  const [openedAt] = useState(() => new Date())
  const maxDate = new Date(openedAt.getTime() + MAX_DAYS_AHEAD * DAY_MS)

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const next: Record<string, string> = {}
    const loadLb = Number(load)
    const departAt = new Date(departure)
    const now = Date.now()
    if (!origin) next.origin = 'Pick an origin from the suggestions.'
    if (!destination) next.destination = 'Pick a destination from the suggestions.'
    if (!Number.isFinite(loadLb) || loadLb < 0 || loadLb > 80_000)
      next.load = 'Enter a load between 0 and 80,000 lb.'
    if (Number.isNaN(departAt.getTime())) next.departure = 'Enter a departure date and time.'
    else if (departAt.getTime() < now - 3_600_000) next.departure = 'Departure cannot be in the past.'
    else if (departAt.getTime() > now + MAX_DAYS_AHEAD * DAY_MS)
      next.departure = `Forecasts reach ${MAX_DAYS_AHEAD} days ahead.`
    setErrors(next)
    if (Object.keys(next).length || !origin || !destination) return
    onSubmit({
      origin,
      destination,
      departure_at: departAt.toISOString(),
      load_weight_lb: Math.round(loadLb),
      interval_miles: interval,
      hos_enabled: hos,
    })
  }

  const fieldError = (local: string, server: string) =>
    errors[local] ?? firstError(serverFieldErrors?.[server])

  return (
    <form onSubmit={submit} className="grid gap-4" noValidate>
      <div className="relative grid gap-3">
        <PlaceInput
          label="Origin"
          value={origin}
          onChange={setOrigin}
          placeholder="City, address or ZIP"
          error={fieldError('origin', 'origin')}
          icon={<MapPin className="size-4" />}
        />
        <PlaceInput
          label="Destination"
          value={destination}
          onChange={setDestination}
          placeholder="City, address or ZIP"
          error={fieldError('destination', 'destination')}
          icon={<Flag className="size-4" />}
        />
        <Button
          type="button"
          variant="outline"
          size="icon"
          aria-label="Swap origin and destination"
          onClick={() => {
            setOrigin(destination)
            setDestination(origin)
          }}
          className="absolute top-[3.1rem] right-2 z-10 size-7 rounded-full bg-background"
        >
          <ArrowUpDown className="size-3.5" />
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="grid gap-1.5">
          <Label htmlFor="departure" className="text-xs text-muted-foreground">
            <CalendarClock className="size-3.5" /> Departure
          </Label>
          <Input
            id="departure"
            type="datetime-local"
            value={departure}
            min={toLocalInputValue(openedAt)}
            max={toLocalInputValue(maxDate)}
            aria-invalid={Boolean(fieldError('departure', 'departure_at'))}
            onChange={(e) => setDeparture(e.target.value)}
            className="text-xs"
          />
          {fieldError('departure', 'departure_at') && (
            <p className="text-xs text-destructive">{fieldError('departure', 'departure_at')}</p>
          )}
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="load" className="text-xs text-muted-foreground">
            <Weight className="size-3.5" /> Load weight
          </Label>
          <div className="relative">
            <Input
              id="load"
              type="number"
              inputMode="numeric"
              min={0}
              max={80000}
              step={500}
              value={load}
              aria-invalid={Boolean(fieldError('load', 'load_weight_lb'))}
              onChange={(e) => setLoad(e.target.value)}
              className="pr-9"
            />
            <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-xs text-muted-foreground">
              lb
            </span>
          </div>
          {fieldError('load', 'load_weight_lb') && (
            <p className="text-xs text-destructive">{fieldError('load', 'load_weight_lb')}</p>
          )}
        </div>
      </div>

      <div className="grid gap-1.5">
        <Label className="text-xs text-muted-foreground">
          <Route className="size-3.5" /> Weather checkpoint every
        </Label>
        <ToggleGroup
          type="single"
          value={String(interval)}
          onValueChange={(v) => v && setIntervalMiles(Number(v) as IntervalMiles)}
          className="w-full"
          aria-label="Checkpoint interval"
        >
          {INTERVALS.map((miles) => (
            <ToggleGroupItem key={miles} value={String(miles)}>
              {miles} mi
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>

      <div className="flex items-center justify-between rounded-lg border px-3 py-2.5">
        <div className="flex items-center gap-1.5">
          <Label htmlFor="hos" className="text-sm">
            Hours-of-service rest stops
          </Label>
          <Tooltip>
            <TooltipTrigger asChild>
              <button type="button" aria-label="About hours-of-service" className="text-muted-foreground">
                <Info className="size-3.5" />
              </button>
            </TooltipTrigger>
            <TooltipContent className="max-w-64">
              Adds a 30-minute break after 8 hours of driving and a 10-hour reset after 11 hours, so ETAs on
              long trips match when a real truck arrives.
            </TooltipContent>
          </Tooltip>
        </div>
        <Switch id="hos" checked={hos} onCheckedChange={setHos} />
      </div>

      <Button type="submit" size="lg" disabled={loading} className="w-full">
        {loading ? <Loader2 className="animate-spin" /> : <Route />}
        {loading ? 'Planning routes…' : 'Find the safest route'}
      </Button>

      <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
        <span>Try a trip:</span>
        {DEMO_TRIPS.map((trip) => (
          <Button
            key={trip.name}
            type="button"
            variant="outline"
            size="sm"
            className="h-6 rounded-full px-2.5 text-xs font-normal"
            onClick={() => {
              setOrigin(trip.origin)
              setDestination(trip.destination)
            }}
          >
            {trip.name}
          </Button>
        ))}
      </div>
    </form>
  )
}