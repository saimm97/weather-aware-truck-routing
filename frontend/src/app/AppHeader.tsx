import { Truck } from 'lucide-react'
import type { ReactNode } from 'react'
import { ThemeToggle } from '@/components/ThemeToggle'
import type { Theme } from '@/hooks/useTheme'

interface Props {
  theme: Theme
  onToggleTheme: () => void
  /** The trip planner bar. */
  children: ReactNode
}

/** Brand, trip bar and theme toggle. The toggle sits beside the brand on small screens. */
export function AppHeader({ theme, onToggleTheme, children }: Props) {
  return (
    <header className="z-10 border-b bg-card px-4 py-3 shadow-sm">
      <div className="flex flex-wrap items-start gap-x-6 gap-y-3 xl:flex-nowrap xl:items-center">
        <div className="flex items-center gap-2.5 xl:w-52 xl:shrink-0">
          <div className="flex size-9 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
            <Truck className="size-5" />
          </div>
          <div className="leading-tight">
            <p className="text-sm font-semibold">Weather-Aware Routing</p>
            <p className="text-[11px] text-muted-foreground">Safest truck route by forecast</p>
          </div>
          <ThemeToggle theme={theme} onToggle={onToggleTheme} className="ml-auto xl:hidden" />
        </div>
        <div className="w-full min-w-0 xl:flex-1">{children}</div>
        <ThemeToggle theme={theme} onToggle={onToggleTheme} className="hidden xl:inline-flex" />
      </div>
    </header>
  )
}
