import type { Place } from '../api/types'

const city = (label: string, lat: number, lon: number): Place => ({ label, lat, lon })

export const DEMO_TRIPS: { name: string; origin: Place; destination: Place }[] = [
  {
    name: 'Chicago → Denver',
    origin: city('Chicago, IL', 41.8781, -87.6298),
    destination: city('Denver, CO', 39.7392, -104.9903),
  },
  {
    name: 'Seattle → Salt Lake City',
    origin: city('Seattle, WA', 47.6062, -122.3321),
    destination: city('Salt Lake City, UT', 40.7608, -111.891),
  },
  {
    name: 'Dallas → Atlanta',
    origin: city('Dallas, TX', 32.7767, -96.797),
    destination: city('Atlanta, GA', 33.749, -84.388),
  },
]
