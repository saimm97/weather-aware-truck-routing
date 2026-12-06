import { Truck } from 'lucide-react'
import type { ReactNode } from 'react'
import { ThemeToggle } from '@/components/ThemeToggle'
import { HOME_HREF } from './useHashRoute'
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
          <a href={HOME_HREF} className="flex items-center gap-2.5" title="Back to the home page">
            <span className="flex size-9 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
              <Truck className="size-5" />
            </span>
            <span className="leading-tight">
              <span className="block text-sm font-semibold">Weather-Aware Routing</span>
              <span className="block text-[11px] text-muted-foreground">Safest truck route by forecast</span>
            </span>
          </a>
          <ThemeToggle theme={theme} onToggle={onToggleTheme} className="ml-auto xl:hidden" />
        </div>
        <div className="w-full min-w-0 xl:flex-1">{children}</div>
        <ThemeToggle theme={theme} onToggle={onToggleTheme} className="hidden xl:inline-flex" />
      </div>
    </header>
  )
}
