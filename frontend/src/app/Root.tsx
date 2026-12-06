import { LandingPage } from '@/features/landing/LandingPage'
import App from './App'
import { useHashRoute } from './useHashRoute'

/** Landing page first; the planner lives at `#/plan`. */
export function Root() {
  return useHashRoute() === 'plan' ? <App /> : <LandingPage />
}
