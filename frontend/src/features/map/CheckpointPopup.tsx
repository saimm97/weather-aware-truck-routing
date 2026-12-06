import { Popup } from 'react-map-gl/maplibre'
import type { Checkpoint, RouteOption, WeatherSample } from '@/api/types'
import { RiskBadge } from '@/components/RiskBadge'
import { formatDateTime } from '@/lib/format'

interface Props {
  route: RouteOption
  checkpoint: Checkpoint
  onClose: () => void
}

/** Weather and risk at one checkpoint, at the time the truck gets there. */
export function CheckpointPopup({ route, checkpoint: cp, onClose }: Props) {
  return (
    <Popup
      longitude={cp.lon}
      latitude={cp.lat}
      anchor="bottom"
      offset={12}
      closeOnClick={false}
      onClose={onClose}
      maxWidth="270px"
    >
      <div className="grid gap-1.5 text-xs">
        <div className="flex items-center justify-between gap-3 pr-5">
          <p className="font-semibold">
            {route.label} · mile {Math.round(cp.mile)}
          </p>
          <RiskBadge level={cp.level} className="px-2" />
        </div>
        <p className="text-muted-foreground">ETA {formatDateTime(cp.eta)}</p>
        {cp.weather && <WeatherGrid weather={cp.weather} />}
        {cp.weather?.temp_f != null && <p className="text-muted-foreground">{cp.weather.temp_f}°F</p>}
        {cp.reasons.length > 0 && (
          <ul className="list-disc pl-4 text-muted-foreground">
            {cp.reasons.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
        )}
      </div>
    </Popup>
  )
}

function WeatherGrid({ weather }: { weather: WeatherSample }) {
  return (
    <dl className="grid grid-cols-3 gap-1 rounded-md bg-muted p-1.5 text-center tabular-nums">
      <div>
        <dt className="text-[10px] text-muted-foreground">Wind / gust</dt>
        <dd className="font-medium">
          {weather.wind_mph.toFixed(0)}
          {weather.gust_mph != null && `/${weather.gust_mph.toFixed(0)}`} mph
        </dd>
      </div>
      <div>
        <dt className="text-[10px] text-muted-foreground">Rain</dt>
        <dd className="font-medium">{weather.rain_in_hr.toFixed(2)} in/h</dd>
      </div>
      <div>
        <dt className="text-[10px] text-muted-foreground">Snow</dt>
        <dd className="font-medium">{weather.snow_in_hr.toFixed(1)} in/h</dd>
      </div>
    </dl>
  )
}
