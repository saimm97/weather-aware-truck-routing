import { ShieldCheck } from 'lucide-react'
import { RISK_LEVELS } from '@/lib/risk'

const [LOW, MODERATE, HIGH] = RISK_LEVELS.map((level) => level.color)
const SELECTED = 'M48 268 C 140 300, 210 250, 270 214 S 400 150, 472 92'
const ALTERNATIVES = ['M48 268 C 120 170, 260 110, 472 92', 'M48 268 C 150 215, 320 165, 472 92']
const CHECKPOINTS: [number, number, string][] = [
  [96, 284, LOW],
  [158, 279, LOW],
  [214, 254, MODERATE],
  [270, 214, HIGH],
  [330, 180, MODERATE],
  [392, 140, LOW],
  [440, 110, LOW],
]

/** A drawn preview of the planner: three routes, the safest one coloured by risk, a heat patch. */
export function HeroIllustration() {
  return (
    <div className="relative overflow-hidden rounded-2xl border bg-card shadow-xl" aria-hidden="true">
      <svg viewBox="0 0 520 360" className="block w-full text-muted-foreground">
        <defs>
          <pattern id="hero-grid" width="24" height="24" patternUnits="userSpaceOnUse">
            <circle cx="1" cy="1" r="1" fill="currentColor" opacity="0.18" />
          </pattern>
          <radialGradient id="hero-heat">
            <stop offset="0" stopColor={HIGH} stopOpacity="0.35" />
            <stop offset="1" stopColor={HIGH} stopOpacity="0" />
          </radialGradient>
          <linearGradient id="hero-risk" x1="48" y1="0" x2="472" y2="0" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor={LOW} />
            <stop offset="0.38" stopColor={MODERATE} />
            <stop offset="0.52" stopColor={HIGH} />
            <stop offset="0.7" stopColor={MODERATE} />
            <stop offset="0.85" stopColor={LOW} />
          </linearGradient>
        </defs>
        <rect width="520" height="360" fill="url(#hero-grid)" />
        <ellipse cx="262" cy="206" rx="120" ry="80" fill="url(#hero-heat)" />
        {ALTERNATIVES.map((d) => (
          <path
            key={d}
            d={d}
            fill="none"
            stroke="currentColor"
            strokeOpacity="0.35"
            strokeWidth="5"
            strokeLinecap="round"
          />
        ))}
        <path d={SELECTED} fill="none" stroke="var(--card)" strokeWidth="11" strokeLinecap="round" />
        <path d={SELECTED} fill="none" stroke="url(#hero-risk)" strokeWidth="7" strokeLinecap="round" />
        {CHECKPOINTS.map(([x, y, color]) => (
          <circle key={x} cx={x} cy={y} r="5" fill={color} stroke="var(--card)" strokeWidth="2" />
        ))}
        <rect
          x="40"
          y="260"
          width="16"
          height="16"
          rx="3"
          transform="rotate(45 48 268)"
          fill="var(--foreground)"
        />
        <circle cx="472" cy="92" r="9" fill="var(--foreground)" stroke="var(--card)" strokeWidth="3" />
      </svg>

      <div className="absolute top-4 left-4 rounded-xl bg-primary px-3.5 py-2.5 text-primary-foreground shadow-lg">
        <p className="flex items-center gap-1.5 text-[10px] font-medium tracking-wide uppercase opacity-80">
          <ShieldCheck className="size-3" /> Recommended
        </p>
        <p className="text-sm font-semibold">Route C · 0 mi Severe</p>
      </div>

      <div className="absolute right-4 bottom-4 left-4 rounded-xl border bg-card/95 px-3.5 py-2.5 shadow-md backdrop-blur">
        <div className="flex items-center justify-between text-xs">
          <span className="font-medium">Forecast +6 h</span>
          <span className="text-muted-foreground">truck at mile 312</span>
        </div>
        <div className="mt-2 h-1.5 rounded-full bg-muted">
          <div className="h-full w-1/4 rounded-full bg-primary" />
        </div>
      </div>
    </div>
  )
}
