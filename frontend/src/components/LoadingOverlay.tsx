import { Check, Loader2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { cn } from '@/lib/utils'

const STEPS = [
  'Finding 3 truck routes',
  'Placing weather checkpoints',
  'Reading forecasts at each ETA',
  'Ranking by risk',
]

export function LoadingOverlay() {
  const [step, setStep] = useState(0)
  useEffect(() => {
    const id = window.setInterval(() => setStep((s) => Math.min(s + 1, STEPS.length - 1)), 1200)
    return () => window.clearInterval(id)
  }, [])
  return (
    <div className="absolute inset-0 flex items-center justify-center bg-background/50 backdrop-blur-[2px]">
      <div role="status" className="w-72 rounded-2xl border bg-card p-5 text-card-foreground shadow-xl">
        <p className="mb-3 text-sm font-semibold">Planning your trip</p>
        <ol className="grid gap-2">
          {STEPS.map((s, i) => (
            <li
              key={s}
              className={cn('flex items-center gap-2 text-sm', i > step && 'text-muted-foreground')}
            >
              {i < step ? (
                <Check className="size-4 text-emerald-600" />
              ) : i === step ? (
                <Loader2 className="size-4 animate-spin text-primary" />
              ) : (
                <span className="size-4" />
              )}
              {s}
            </li>
          ))}
        </ol>
      </div>
    </div>
  )
}
