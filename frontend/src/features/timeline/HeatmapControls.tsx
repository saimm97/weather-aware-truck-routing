import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { HEAT_METRICS, type HeatMetric } from '@/lib/heatmap'

interface Props {
  visible: boolean
  onVisibleChange: (visible: boolean) => void
  metric: HeatMetric
  onMetricChange: (metric: HeatMetric) => void
}

/** Heatmap on/off and which forecast value it shows. */
export function HeatmapControls({ visible, onVisibleChange, metric, onMetricChange }: Props) {
  return (
    <div className="ml-auto flex flex-wrap items-center gap-3">
      <div className="flex items-center gap-2">
        <Switch id="heatmap-visible" checked={visible} onCheckedChange={onVisibleChange} />
        <Label htmlFor="heatmap-visible" className="text-xs">
          Weather heatmap
        </Label>
      </div>
      <ToggleGroup
        type="single"
        value={metric}
        onValueChange={(v) => v && onMetricChange(v as HeatMetric)}
        aria-label="Heatmap layer"
        disabled={!visible}
      >
        {HEAT_METRICS.map((m) => (
          <ToggleGroupItem
            key={m.id}
            value={m.id}
            className="h-8 px-2.5 text-xs data-[state=on]:bg-primary data-[state=on]:text-primary-foreground"
          >
            {m.id === 'level' ? 'Risk' : m.label}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </div>
  )
}
