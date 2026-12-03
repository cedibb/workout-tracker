import type { HeatmapCell } from '@/lib/analytics'
import { cn } from '@/lib/cn'
import { formatDate } from '@/lib/date'

export function Heatmap({ cells, label }: { cells: HeatmapCell[]; label: string }) {
  const weeks: HeatmapCell[][] = []
  for (let index = 0; index < cells.length; index += 7) {
    weeks.push(cells.slice(index, index + 7))
  }
  const max = Math.max(1, ...cells.map((cell) => cell.workouts))

  const shadeClass = (count: number, disabled: boolean): string => {
    if (disabled) return 'bg-transparent'
    if (count === 0) return 'bg-subtle'
    const ratio = count / max
    if (ratio <= 0.34) return 'bg-accent/30'
    if (ratio <= 0.67) return 'bg-accent/60'
    return 'bg-accent'
  }

  return (
    <div className="flex gap-1">
      <div className="flex shrink-0 flex-col justify-between py-0.5 text-[9px] text-muted">
        <span>Mon</span>
        <span>Wed</span>
        <span>Fri</span>
      </div>
      <p className="sr-only">{label}</p>
      <div
        className="no-scrollbar flex flex-1 gap-[3px] overflow-x-auto"
        aria-hidden="true"
      >
        {weeks.map((week) => (
          <div key={week[0]?.date ?? 'week'} className="flex flex-col gap-[3px]">
            {week.map((cell) => (
              <div
                key={cell.date}
                title={`${formatDate(cell.timestamp)} · ${cell.workouts} ${
                  cell.workouts === 1 ? 'workout' : 'workouts'
                }`}
                className={cn('h-2.5 w-2.5 rounded-[2px]', shadeClass(cell.workouts, cell.disabled))}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}

export function HeatmapLegend() {
  return (
    <div className="flex items-center justify-end gap-1 text-[10px] text-muted">
      <span>Less</span>
      <span className="h-2.5 w-2.5 rounded-[2px] bg-subtle" />
      <span className="h-2.5 w-2.5 rounded-[2px] bg-accent/30" />
      <span className="h-2.5 w-2.5 rounded-[2px] bg-accent/60" />
      <span className="h-2.5 w-2.5 rounded-[2px] bg-accent" />
      <span>More</span>
    </div>
  )
}
