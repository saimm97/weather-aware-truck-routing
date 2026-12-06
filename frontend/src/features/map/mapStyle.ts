import type { HeatmapLayerSpecification } from 'maplibre-gl'
import type { Theme } from '@/hooks/useTheme'

// Free, keyless OpenFreeMap vector styles. VITE_MAP_STYLE_URL overrides both if set.
export const MAP_STYLES: Record<Theme, string> = {
  light: import.meta.env.VITE_MAP_STYLE_URL || 'https://tiles.openfreemap.org/styles/positron',
  dark: import.meta.env.VITE_MAP_STYLE_URL || 'https://tiles.openfreemap.org/styles/dark',
}

export const US_VIEW = { longitude: -96, latitude: 38.5, zoom: 3.6 }
export const DEFAULT_PADDING = { top: 60, bottom: 60, left: 60, right: 60 }
export type FitPadding = typeof DEFAULT_PADDING

/** Line and outline colours that read on each base map. */
export const LINE_COLORS: Record<
  Theme,
  { altCasing: string; altLine: string; selectedCasing: string; dotStroke: string }
> = {
  light: { altCasing: '#ffffff', altLine: '#94a3b8', selectedCasing: '#0f172a', dotStroke: '#ffffff' },
  dark: { altCasing: '#0f172a', altLine: '#64748b', selectedCasing: '#f8fafc', dotStroke: '#0f172a' },
}

export const HEAT_COLOR: HeatmapLayerSpecification['paint'] = {
  'heatmap-color': [
    'interpolate',
    ['linear'],
    ['heatmap-density'],
    0,
    'rgba(0,0,0,0)',
    0.12,
    'rgba(234,179,8,0)',
    0.25,
    'rgba(234,179,8,0.45)',
    0.5,
    'rgba(234,88,12,0.55)',
    0.75,
    'rgba(220,38,38,0.6)',
    1,
    'rgba(126,34,206,0.7)',
  ],
  'heatmap-opacity': ['interpolate', ['linear'], ['zoom'], 7, 0.85, 10, 0.3],
}

export const ROUND_LINE = { 'line-join': 'round', 'line-cap': 'round' } as const
