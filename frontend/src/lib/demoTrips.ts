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
  {
    name: 'Minneapolis → Kansas City',
    origin: city('Minneapolis, MN', 44.9778, -93.265),
    destination: city('Kansas City, MO', 39.0997, -94.5786),
  },
  {
    name: 'Los Angeles → Phoenix',
    origin: city('Los Angeles, CA', 34.0522, -118.2437),
    destination: city('Phoenix, AZ', 33.4484, -112.074),
  },
  {
    name: 'New York → Boston',
    origin: city('New York, NY', 40.7128, -74.006),
    destination: city('Boston, MA', 42.3601, -71.0589),
  },
  {
    name: 'Denver → Salt Lake City',
    origin: city('Denver, CO', 39.7392, -104.9903),
    destination: city('Salt Lake City, UT', 40.7608, -111.891),
  },
  {
    name: 'Houston → New Orleans',
    origin: city('Houston, TX', 29.7604, -95.3698),
    destination: city('New Orleans, LA', 29.9511, -90.0715),
  },
  {
    name: 'Toronto → Chicago',
    origin: city('Toronto, ON', 43.6532, -79.3832),
    destination: city('Chicago, IL', 41.8781, -87.6298),
  },
  {
    name: 'Portland → San Francisco',
    origin: city('Portland, OR', 45.5152, -122.6784),
    destination: city('San Francisco, CA', 37.7749, -122.4194),
  },
  {
    name: 'Detroit → Nashville',
    origin: city('Detroit, MI', 42.3314, -83.0458),
    destination: city('Nashville, TN', 36.1627, -86.7816),
  },
  {
    name: 'Miami → Charlotte',
    origin: city('Miami, FL', 25.7617, -80.1918),
    destination: city('Charlotte, NC', 35.2271, -80.8431),
  },
]
