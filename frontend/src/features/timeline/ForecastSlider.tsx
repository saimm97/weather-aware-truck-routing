import { Slider } from '@/components/ui/slider'

const HOUR_MARKS = [0, 12, 24, 36, 48]

interface Props {
  hour: number
  hours: number
  /** Called when the user drags; the dock stops playback first. */
  onChange: (hour: number) => void
}

export function ForecastSlider({ hour, hours, onChange }: Props) {
  return (
    <>
      <Slider
        className="mt-3"
        min={0}
        max={hours}
        step={1}
        value={[hour]}
        onValueChange={([h]) => onChange(h)}
        aria-label="Forecast hour"
      />
      <div className="mt-1 flex justify-between text-[10px] text-muted-foreground tabular-nums">
        {HOUR_MARKS.map((h) => (
          <span key={h}>{h} h</span>
        ))}
      </div>
    </>
  )
}
