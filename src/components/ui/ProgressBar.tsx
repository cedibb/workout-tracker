import { cn } from '@/lib/cn'

export function ProgressBar({
  value,
  className,
  label,
}: {
  /** 0 to 1 */
  value: number
  className?: string
  label?: string
}) {
  const percent = Math.round(Math.min(1, Math.max(0, value)) * 100)
  return (
    <div
      className={cn('h-1.5 w-full overflow-hidden rounded-full bg-subtle', className)}
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
      aria-label={label}
    >
      <div
        className="h-full rounded-full bg-accent transition-[width] duration-300"
        style={{ width: `${percent}%` }}
      />
    </div>
  )
}
