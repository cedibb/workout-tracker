import { cn } from '@/lib/cn'

export interface TabOption<T extends string> {
  value: T
  label: string
}

export function Tabs<T extends string>({
  value,
  options,
  onChange,
  className,
}: {
  value: T
  options: TabOption<T>[]
  onChange: (value: T) => void
  className?: string
}) {
  return (
    <div
      role="tablist"
      className={cn(
        'no-scrollbar flex gap-1 overflow-x-auto rounded-xl border border-subtle bg-surface p-1',
        className,
      )}
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="tab"
          aria-selected={option.value === value}
          onClick={() => onChange(option.value)}
          className={cn(
            'h-9 shrink-0 rounded-lg px-3 text-sm font-medium transition-colors',
            option.value === value
              ? 'bg-accent-soft text-accent'
              : 'text-muted hover:bg-raised hover:text-content',
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}
