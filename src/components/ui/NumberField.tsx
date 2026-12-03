import { useEffect, useId, useState } from 'react'

import { cn } from '@/lib/cn'
import { parseDecimalInput } from '@/lib/units'

export interface NumberFieldProps {
  label?: string
  value: number | null
  onChange: (value: number | null) => void
  unit?: string
  placeholder?: string
  inputMode?: 'decimal' | 'numeric'
  min?: number
  max?: number
  step?: number
  disabled?: boolean
  compact?: boolean
  ariaLabel?: string
  className?: string
}

function toDraft(value: number | null): string {
  return value === null || !Number.isFinite(value) ? '' : String(value)
}

export function NumberField({
  label,
  value,
  onChange,
  unit,
  placeholder,
  inputMode = 'decimal',
  min,
  max,
  disabled,
  compact = false,
  ariaLabel,
  className,
}: NumberFieldProps) {
  const id = useId()
  const [draft, setDraft] = useState(() => toDraft(value))

  useEffect(() => {
    if (parseDecimalInput(draft) !== value) setDraft(toDraft(value))
    // Only resync when the external value changes to something the draft does not represent.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value])

  const commit = (raw: string) => {
    setDraft(raw)
    onChange(parseDecimalInput(raw))
  }

  const clampOnBlur = () => {
    const parsed = parseDecimalInput(draft)
    if (parsed === null) return
    let next = parsed
    if (min !== undefined) next = Math.max(min, next)
    if (max !== undefined) next = Math.min(max, next)
    if (next !== parsed) {
      setDraft(String(next))
      onChange(next)
    }
  }

  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      {label && (
        <label htmlFor={id} className="text-xs font-medium text-muted">
          {label}
        </label>
      )}
      <div className="relative">
        <input
          id={id}
          type="text"
          inputMode={inputMode}
          enterKeyHint="done"
          autoComplete="off"
          value={draft}
          placeholder={placeholder}
          disabled={disabled}
          aria-label={ariaLabel ?? label}
          onChange={(event) => commit(event.target.value)}
          onBlur={clampOnBlur}
          onFocus={(event) => event.target.select()}
          className={cn(
            'w-full rounded-lg border border-subtle bg-raised text-base text-content placeholder:text-muted/50 disabled:opacity-50',
            compact ? 'h-11 px-2 text-center' : 'h-11 px-3',
            unit && 'pr-9',
          )}
        />
        {unit && (
          <span className="pointer-events-none absolute inset-y-0 right-2 flex items-center text-xs text-muted">
            {unit}
          </span>
        )}
      </div>
    </div>
  )
}
