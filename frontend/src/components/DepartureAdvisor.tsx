import { Clock } from 'lucide-react'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { cn } from '@/lib/utils'
import type { PlanResponse } from '../api/types'
import { formatDateTime } from '../lib/format'
import { riskInfo } from '../lib/risk'

export function DepartureAdvisor({ plan }: { plan: PlanResponse }) {
  const advisor = plan.departure_advisor
  return (
    <div className="grid gap-3 rounded-xl border p-3">
      <p className="flex items-start gap-2 text-sm">
        <Clock className="mt-0.5 size-4 shrink-0 text-primary" />
        {advisor.message}
      </p>
      <div className="flex items-end gap-1" role="list" aria-label="Worst risk by departure time">
        {advisor.options.map((o) => {
          const info = riskInfo(o.max_level)
          const best = o.offset_hours === advisor.best_offset_hours
          return (
            <Tooltip key={o.offset_hours}>
              <TooltipTrigger asChild>
                <div role="listitem" className="flex flex-1 flex-col items-center gap-1">
                  <div
                    className={cn(
                      'w-full rounded-sm',
                      best && 'ring-2 ring-primary ring-offset-2 ring-offset-card',
                    )}
                    style={{ backgroundColor: info.color, height: 10 + o.max_level * 7 }}
                  />
                  <span className="text-[10px] text-muted-foreground tabular-nums">+{o.offset_hours}</span>
                </div>
              </TooltipTrigger>
              <TooltipContent>
                Leave {formatDateTime(o.departure_at)} · Route {o.route_id} · worst {info.label}
                <br />
                {Math.round(o.severe_miles)} severe mi · {Math.round(o.high_miles)} high mi
              </TooltipContent>
            </Tooltip>
          )
        })}
      </div>
      <p className="text-[11px] text-muted-foreground">Hours after your planned departure</p>
    </div>
  )
}
