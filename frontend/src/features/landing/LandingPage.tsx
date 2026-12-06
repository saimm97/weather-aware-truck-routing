import { ArrowRight, Truck } from 'lucide-react'
import { HOME_HREF, PLANNER_HREF } from '@/app/useHashRoute'
import { ThemeToggle } from '@/components/ThemeToggle'
import { Button } from '@/components/ui/button'
import { useTheme } from '@/hooks/useTheme'
import { RISK_LEVELS } from '@/lib/risk'
import { FEATURES, STEPS } from './content'
import { HeroIllustration } from './HeroIllustration'

/** Welcome page: what the planner does and one way in. */
export function LandingPage() {
  const [theme, toggleTheme] = useTheme()

  return (
    <div className="h-full overflow-y-auto bg-background text-foreground">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
        <a href={HOME_HREF} className="flex items-center gap-2.5">
          <span className="flex size-9 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
            <Truck className="size-5" />
          </span>
          <span className="text-sm font-semibold">Weather-Aware Routing</span>
        </a>
        <div className="flex items-center gap-2">
          <ThemeToggle theme={theme} onToggle={toggleTheme} />
          <Button asChild variant="outline" size="sm">
            <a href={PLANNER_HREF}>Open the planner</a>
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6">
        <section className="grid items-center gap-12 py-12 lg:grid-cols-[1.05fr_1fr] lg:py-20">
          <div>
            <p className="text-sm font-medium text-primary">For truck drivers and dispatchers</p>
            <h1 className="mt-3 text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
              Choose the safest truck route before the weather chooses for you
            </h1>
            <p className="mt-5 max-w-xl text-lg text-pretty text-muted-foreground">
              Compare three truck routes by the wind, rain and snow your rig will meet at each checkpoint, at
              the time it gets there. Ranked by risk, then travel time, with the reasons spelled out.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Button asChild size="lg" className="h-11 px-6 text-base">
                <a href={PLANNER_HREF}>
                  Open the planner <ArrowRight />
                </a>
              </Button>
              <Button
                variant="ghost"
                size="lg"
                className="h-11 text-base"
                onClick={() =>
                  document.getElementById('how-it-works')?.scrollIntoView({ behavior: 'smooth' })
                }
              >
                How it works
              </Button>
            </div>
            <ul className="mt-8 flex flex-wrap gap-x-4 gap-y-2 text-xs text-muted-foreground">
              {RISK_LEVELS.map((level) => (
                <li key={level.label} className="flex items-center gap-1.5">
                  <span className="size-2.5 rounded-full" style={{ backgroundColor: level.color }} />
                  {level.label}
                </li>
              ))}
            </ul>
          </div>
          <HeroIllustration />
        </section>

        <section aria-label="Features" className="grid gap-4 border-t py-14 md:grid-cols-3">
          {FEATURES.map(({ icon: Icon, title, text }) => (
            <div key={title} className="rounded-2xl border bg-card p-6">
              <span className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <Icon className="size-5" />
              </span>
              <h2 className="mt-4 font-semibold">{title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{text}</p>
            </div>
          ))}
        </section>

        <section id="how-it-works" className="scroll-mt-6 border-t py-14">
          <h2 className="text-2xl font-semibold tracking-tight">How it works</h2>
          <ol className="mt-8 grid gap-8 md:grid-cols-3">
            {STEPS.map(({ icon: Icon, title, text }, i) => (
              <li key={title} className="flex gap-4">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground">
                  {i + 1}
                </span>
                <div>
                  <h3 className="flex items-center gap-2 font-medium">
                    <Icon className="size-4 text-muted-foreground" /> {title}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{text}</p>
                </div>
              </li>
            ))}
          </ol>
          <div className="mt-12 flex flex-col items-start justify-between gap-4 rounded-2xl bg-primary px-8 py-7 text-primary-foreground sm:flex-row sm:items-center">
            <div>
              <p className="text-lg font-semibold">Plan your next trip in under a minute</p>
              <p className="text-sm opacity-80">No sign-up. Try a demo trip or enter your own.</p>
            </div>
            <Button asChild size="lg" variant="secondary" className="h-11 px-6 text-base">
              <a href={PLANNER_HREF}>
                Open the planner <ArrowRight />
              </a>
            </Button>
          </div>
        </section>
      </main>

      <footer className="border-t">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-6 py-6 text-xs text-muted-foreground sm:flex-row sm:justify-between">
          <p>Built with React, Django and MapLibre.</p>
          <p>Routing © TomTom · Weather © Open-Meteo · Map © OpenFreeMap</p>
        </div>
      </footer>
    </div>
  )
}
