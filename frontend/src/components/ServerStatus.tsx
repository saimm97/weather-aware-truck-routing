import { useQuery } from '@tanstack/react-query'
import { Loader2, ServerCrash } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { api } from '../api/client'

/** The free API host sleeps when idle. Ping it on load and explain any wait. */
export function ServerStatus() {
  const { isPending, isError, refetch } = useQuery({
    queryKey: ['health'],
    queryFn: api.health,
    retry: 2,
    staleTime: Infinity,
  })
  const [slow, setSlow] = useState(false)
  useEffect(() => {
    const id = setTimeout(() => setSlow(true), 2500)
    return () => clearTimeout(id)
  }, [])

  if (isError) {
    return (
      <div className="flex items-center justify-center gap-2 bg-destructive px-4 py-1.5 text-xs text-white">
        <ServerCrash className="size-3.5" /> The API server is not responding.
        <Button size="sm" variant="secondary" className="h-6 px-2 text-xs" onClick={() => refetch()}>
          Retry
        </Button>
      </div>
    )
  }
  if (isPending && slow) {
    return (
      <div className="flex items-center justify-center gap-2 bg-amber-500 px-4 py-1.5 text-xs text-white">
        <Loader2 className="size-3.5 animate-spin" />
        Waking up the API server (free hosting sleeps when idle). This can take up to a minute…
      </div>
    )
  }
  return null
}
