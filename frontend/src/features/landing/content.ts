import { CalendarClock, CloudSun, Layers, Route, ShieldCheck, Truck } from 'lucide-react'

export const FEATURES = [
  {
    icon: CloudSun,
    title: 'Weather at your ETA',
    text: 'Forecasts are read for the hour your truck reaches each checkpoint, every 10, 25 or 50 miles. Not the weather at departure.',
  },
  {
    icon: Layers,
    title: '48-hour risk heatmap',
    text: 'Scrub or play a 0 to 48 hour timeline over the whole corridor and watch wind, rain and snow move across your route.',
  },
  {
    icon: CalendarClock,
    title: 'Best time to leave',
    text: 'Compares departures over the next 24 hours and tells you when leaving later avoids the worst of it.',
  },
]

export const STEPS = [
  {
    icon: Truck,
    title: 'Enter the trip',
    text: 'Origin, destination, departure time and load weight.',
  },
  {
    icon: Route,
    title: 'Get 3 truck routes',
    text: 'Truck-legal options with traffic-aware travel times, checked against the forecast at every checkpoint.',
  },
  {
    icon: ShieldCheck,
    title: 'Pick the safest',
    text: 'Routes are ranked by No Travel, Severe and High miles, then average risk, then travel time, with the reasons spelled out.',
  },
]
