import { formatDecimal } from '@/lib/units'

export function ValueBars({
  items,
  unit,
  emptyLabel,
}: {
  items: { key: string; name: string; value: number }[]
  unit?: string
  emptyLabel: string
}) {
  if (items.length === 0) {
    return <p className="text-sm text-muted">{emptyLabel}</p>
  }
  const max = Math.max(...items.map((item) => item.value), 1)
  return (
    <ul className="space-y-2">
      {items.map((item) => (
        <li key={item.key}>
          <div className="flex items-baseline justify-between gap-2 text-sm">
            <span className="min-w-0 truncate text-content">{item.name}</span>
            <span className="shrink-0 tabular-nums text-muted">
              {formatDecimal(item.value, 0)}
              {unit ? ` ${unit}` : ''}
            </span>
          </div>
          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-subtle">
            <div
              className="h-full rounded-full bg-accent"
              style={{ width: `${Math.round((item.value / max) * 100)}%` }}
            />
          </div>
        </li>
      ))}
    </ul>
  )
}
