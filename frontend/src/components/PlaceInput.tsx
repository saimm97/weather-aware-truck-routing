import { useQuery } from '@tanstack/react-query'
import { Loader2, MapPin } from 'lucide-react'
import { useId, useState } from 'react'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { cn } from '@/lib/utils'
import { api } from '../api/client'
import type { Place } from '../api/types'
import { useDebouncedValue } from '../hooks/useDebouncedValue'

interface Props {
  label: string
  value: Place | null
  onChange: (place: Place | null) => void
  placeholder?: string
  error?: string
  icon?: React.ReactNode
}

/** Accessible autocomplete (WAI-ARIA combobox pattern) backed by the server-side geocoder. */
export function PlaceInput({ label, value, onChange, placeholder, error, icon }: Props) {
  const id = useId()
  const [text, setText] = useState(value?.label ?? '')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const [lastValue, setLastValue] = useState(value)

  // Keep the text in sync when the parent changes the value (swap button, demo trips).
  if (value !== lastValue) {
    setLastValue(value)
    setText(value?.label ?? '')
  }

  const query = useDebouncedValue(text.trim(), 300)
  const enabled = open && query.length >= 3 && query !== value?.label
  const { data, isFetching, isError } = useQuery({
    queryKey: ['geocode', query.toLowerCase()],
    queryFn: ({ signal }) => api.geocode(query, signal),
    enabled,
    staleTime: Infinity,
  })
  const results = enabled ? (data?.results ?? []) : []
  const showList = open && (results.length > 0 || isError)

  const choose = (place: Place) => {
    onChange(place)
    setText(place.label)
    setOpen(false)
  }

  return (
    <div className="relative grid gap-1.5">
      <Label htmlFor={id} className="text-xs text-muted-foreground">
        {label}
      </Label>
      <div className="relative">
        <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground">
          {icon ?? <MapPin className="size-4" />}
        </span>
        <Input
          id={id}
          role="combobox"
          aria-expanded={showList}
          aria-controls={`${id}-list`}
          aria-autocomplete="list"
          aria-invalid={Boolean(error)}
          autoComplete="off"
          value={text}
          placeholder={placeholder}
          className="pr-8 pl-9"
          onChange={(e) => {
            setText(e.target.value)
            setOpen(true)
            setActive(0)
            if (value) onChange(null)
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          onKeyDown={(e) => {
            if (!results.length) return
            if (e.key === 'ArrowDown') {
              e.preventDefault()
              setActive((a) => (a + 1) % results.length)
            } else if (e.key === 'ArrowUp') {
              e.preventDefault()
              setActive((a) => (a - 1 + results.length) % results.length)
            } else if (e.key === 'Enter') {
              e.preventDefault()
              choose(results[active])
            } else if (e.key === 'Escape') {
              setOpen(false)
            }
          }}
        />
        {isFetching && (
          <Loader2 className="absolute top-1/2 right-3 size-4 -translate-y-1/2 animate-spin text-muted-foreground" />
        )}
      </div>
      {error && <p className="text-xs text-destructive">{error}</p>}
      {showList && (
        <ul
          id={`${id}-list`}
          role="listbox"
          className="absolute top-full z-30 mt-1 max-h-64 w-full overflow-auto rounded-md border bg-popover p-1 text-sm text-popover-foreground shadow-lg"
        >
          {isError && <li className="px-2 py-1.5 text-destructive">Search failed. Try again.</li>}
          {results.map((place, i) => (
            <li
              key={`${place.label}-${i}`}
              role="option"
              aria-selected={i === active}
              onMouseDown={(e) => {
                e.preventDefault()
                choose(place)
              }}
              onMouseEnter={() => setActive(i)}
              className={cn(
                'flex cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5',
                i === active && 'bg-accent text-accent-foreground',
              )}
            >
              <MapPin className="size-3.5 shrink-0 text-muted-foreground" />
              {place.label}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}