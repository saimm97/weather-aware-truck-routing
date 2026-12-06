import { useEffect, useState } from 'react'

export type Page = 'home' | 'plan'

const PLAN_HASH = '#/plan'

function currentPage(): Page {
  return window.location.hash.startsWith(PLAN_HASH) ? 'plan' : 'home'
}

/** Two pages without a router: `#/plan` is the planner, anything else is the landing page. */
export function useHashRoute(): Page {
  const [page, setPage] = useState<Page>(currentPage)
  useEffect(() => {
    const onChange = () => {
      setPage(currentPage())
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])
  return page
}

export const HOME_HREF = '#/'
export const PLANNER_HREF = PLAN_HASH
