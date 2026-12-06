import { memo, useState } from 'react'
import { ArrowLeftRight, RefreshCw, CalendarClock, Flag, Loader2, MapPin, Search, Weight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { cn } from '@/lib/utils'
import type { IntervalMiles } from '@/api/types'
import { MAX_DAYS_AHEAD, type TripDraft } from './trip'
import { toLocalInputValue } from '@/lib/format'
import { DAY_MS } from '@/lib/time'
import { PlaceInput } from './PlaceInput'

interface Props {
  draft: TripDraft
  onChange: (draft: TripDraft) => void
  onSubmit: () => void
  loading: boolean
  errors: Record<string, string | undefined>
  /** The plan on screen was made with different settings. */
  outdated?: boolean
}

const INTERVALS: IntervalMiles[] = [10, 25, 50]

function Field({
  label,
  icon,
  error,
  children,
  className,
}: {
  label: string
  icon: React.ReactNode
  error?: string
  children: React.ReactNode
  className?: string
}) {
  return (
    <div className={cn('grid min-w-0 gap-1', className)}>
      <span className="flex items-center gap-1.5 text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
        {icon} {label}
      </span>
      {children}
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  )
}

/** One search-style bar holding every trip input, like a flight search. Memoised: it skips slider moves. */
export const PlannerBar = memo(function PlannerBar({
  draft,
  onChange,
  onSubmit,
  loading,
  errors,
  outdated = false,
}: Props) {
  const set = <K extends keyof TripDraft>(key: K, value: TripDraft[K]) => onChange({ ...draft, [key]: value })
  const [now] = useState(() => new Date())

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault()
        onSubmit()
      }}
      className="grid flex-1 items-start gap-3 md:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)_200px_130px_auto_auto_auto]"
    >
      <Field label="From" icon={<MapPin className="size-3" />} error={errors.origin}>
        <PlaceInput
          hideLabel
          label="Origin"
          value={draft.origin}
          onChange={(p) => set('origin', p)}
          placeholder="City or address"
        />
      </Field>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label="Swap origin and destination"
        onClick={() => onChange({ ...draft, origin: draft.destination, destination: draft.origin })}
        className="mt-5 hidden size-9 text-muted-foreground xl:inline-flex"
      >
        <ArrowLeftRight />
      </Button>
      <Field label="To" icon={<Flag className="size-3" />} error={errors.destination}>
        <PlaceInput
          hideLabel
          label="Destination"
          value={draft.destination}
          onChange={(p) => set('destination', p)}
          placeholder="City or address"
        />
      </Field>
      <Field label="Departure" icon={<CalendarClock className="size-3" />} error={errors.departure}>
        <Input
          aria-label="Departure date and time"
          type="datetime-local"
          value={draft.departure}
          min={toLocalInputValue(now)}
          max={toLocalInputValue(new Date(now.getTime() + MAX_DAYS_AHEAD * DAY_MS))}
          onChange={(e) => set('departure', e.target.value)}
          aria-invalid={Boolean(errors.departure)}
          className="text-xs"
        />
      </Field>
      <Field label="Load" icon={<Weight className="size-3" />} error={errors.load}>
        <div className="relative">
          <Input
            aria-label="Load weight in pounds"
            type="number"
            inputMode="numeric"
            min={0}
            max={80000}
            step={500}
            value={draft.load}
            onChange={(e) => set('load', e.target.value)}
            aria-invalid={Boolean(errors.load)}
            className="pr-8"
          />
          <span className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-xs text-muted-foreground">
            lb
          </span>
        </div>
      </Field>
      <Field label="Weather every" icon={null}>
        <ToggleGroup
          type="single"
          value={String(draft.interval)}
          onValueChange={(v) => v && set('interval', Number(v) as IntervalMiles)}
          aria-label="Weather checkpoint interval"
          className="h-9"
        >
          {INTERVALS.map((miles) => (
            <ToggleGroupItem key={miles} value={String(miles)} className="px-2.5 text-xs whitespace-nowrap">
              {miles} mi
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </Field>
      <Field label="Rest stops" icon={null}>
        <Tooltip>
          <TooltipTrigger asChild>
            <div className="flex h-9 items-center gap-2">
              <Switch id="hos" checked={draft.hos} onCheckedChange={(v) => set('hos', v)} />
              <Label htmlFor="hos" className="text-xs font-normal text-muted-foreground">
                HOS
              </Label>
            </div>
          </TooltipTrigger>
          <TooltipContent className="max-w-64">
            Hours of service: add a 30-minute break after 8 h of driving and a 10-hour reset after 11 h, so
            ETAs on long trips match when a real truck arrives.
          </TooltipContent>
        </Tooltip>
      </Field>
      <Button
        type="submit"
        disabled={loading}
        className={cn(
          'relative mt-5 h-9 px-5 md:col-span-2 xl:col-span-1',
          outdated && 'ring-2 ring-primary/30 ring-offset-2 ring-offset-card',
        )}
      >
        {loading ? <Loader2 className="animate-spin" /> : outdated ? <RefreshCw /> : <Search />}
        {loading ? 'Planning…' : outdated ? 'Update plan' : 'Plan route'}
        {outdated && !loading && (
          <span className="absolute -top-1 -right-1 flex size-3" aria-hidden="true">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-amber-400 opacity-75" />
            <span className="relative inline-flex size-3 rounded-full border-2 border-card bg-amber-500" />
          </span>
        )}
      </Button>
    </form>
  )
})
