import { RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'

/** Shown over the map when the trip bar no longer matches the plan on screen. */
export function OutdatedBanner({ onUpdate }: { onUpdate: () => void }) {
  return (
    <div
      role="status"
      className="absolute top-3 left-1/2 flex w-[min(560px,calc(100%-1.5rem))] -translate-x-1/2 items-center gap-3 rounded-xl border border-amber-500/40 bg-card p-2.5 pl-3.5 text-sm shadow-lg"
    >
      <span className="size-2 shrink-0 rounded-full bg-amber-500" aria-hidden="true" />
      <p className="min-w-0 flex-1">
        <span className="font-medium">Settings changed.</span>{' '}
        <span className="text-muted-foreground">Results show the previous trip.</span>
      </p>
      <Button size="sm" onClick={onUpdate}>
        <RefreshCw /> Update plan
      </Button>
    </div>
  )
}
