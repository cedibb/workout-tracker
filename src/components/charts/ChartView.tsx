import {
  Chart,
  registerables,
  type ChartConfiguration,
  type ChartDataset,
  type ChartType,
} from 'chart.js'
import { useEffect, useRef } from 'react'

import { useSettings } from '@/hooks/settingsContext'

Chart.register(...registerables)

const FALLBACK_PALETTE = [
  '#34d399',
  '#60a5fa',
  '#f472b6',
  '#facc15',
  '#a78bfa',
  '#fb923c',
  '#22d3ee',
  '#f87171',
]

export interface ChartSeries {
  label: string
  data: (number | null)[]
  color?: string
  fill?: boolean
}

export interface ChartViewProps {
  type: Extract<ChartType, 'line' | 'bar'>
  labels: string[]
  series: ChartSeries[]
  height?: number
  stacked?: boolean
  integerTicks?: boolean
}

function cssColor(variable: string, fallback: string): string {
  if (typeof window === 'undefined') return fallback
  const value = getComputedStyle(document.documentElement).getPropertyValue(variable).trim()
  return value || fallback
}

function withAlpha(hex: string, alpha: number): string {
  const normalized = hex.replace('#', '')
  if (normalized.length !== 6) return hex
  const r = Number.parseInt(normalized.slice(0, 2), 16)
  const g = Number.parseInt(normalized.slice(2, 4), 16)
  const b = Number.parseInt(normalized.slice(4, 6), 16)
  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}

export function ChartView({
  type,
  labels,
  series,
  height = 220,
  stacked = false,
  integerTicks = false,
}: ChartViewProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const { settings } = useSettings()

  const configKey = JSON.stringify({ type, labels, series, stacked, integerTicks })
  const themeKey = settings.theme

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const accent = cssColor('--app-accent', '#34d399')
    const textColor = cssColor('--app-muted', '#9aa3ad')
    const borderColor = cssColor('--app-border', '#272b31')
    const surface = cssColor('--app-surface', '#141619')

    const datasets = series.map((item, index) => {
      const color = item.color ?? (index === 0 ? accent : FALLBACK_PALETTE[index % FALLBACK_PALETTE.length])
      const dataset: ChartDataset<'line' | 'bar'> = {
        label: item.label,
        data: item.data,
        borderColor: color,
        backgroundColor: type === 'bar' ? withAlpha(color, 0.75) : withAlpha(color, 0.12),
        borderWidth: type === 'line' ? 2 : 0,
        borderRadius: type === 'bar' ? 4 : 0,
        tension: 0.25,
        pointRadius: type === 'line' ? 2 : 0,
        pointHoverRadius: 4,
        fill: type === 'line' ? (item.fill ?? false) : false,
      }
      return dataset
    })

    const config: ChartConfiguration = {
      type,
      data: { labels, datasets },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: {
            display: series.length > 1,
            position: 'bottom',
            labels: { color: textColor, boxWidth: 10, boxHeight: 10, usePointStyle: true },
          },
          tooltip: {
            backgroundColor: surface,
            titleColor: cssColor('--app-content', '#f2f4f6'),
            bodyColor: textColor,
            borderColor,
            borderWidth: 1,
            padding: 10,
          },
        },
        scales: {
          x: {
            stacked,
            ticks: { color: textColor, maxRotation: 0, autoSkip: true, maxTicksLimit: 8 },
            grid: { display: false },
          },
          y: {
            stacked,
            beginAtZero: true,
            ticks: { color: textColor, precision: integerTicks ? 0 : undefined, maxTicksLimit: 5 },
            grid: { color: borderColor },
          },
        },
      },
    }

    const chart = new Chart(canvas, config)
    return () => {
      chart.destroy()
    }
    // configKey and themeKey capture every prop that affects the rendered chart.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [configKey, themeKey])

  return (
    <div style={{ height }} className="relative w-full">
      <canvas ref={canvasRef} role="img" aria-label="Training data chart" />
    </div>
  )
}
