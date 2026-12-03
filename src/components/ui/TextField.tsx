import { useId, type InputHTMLAttributes } from 'react'

import { cn } from '@/lib/cn'

export interface TextFieldProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value' | 'id'> {
  label?: string
  value: string
  onChange: (value: string) => void
  hint?: string
  error?: string
}

export function TextField({
  label,
  value,
  onChange,
  hint,
  error,
  className,
  ...props
}: TextFieldProps) {
  const id = useId()
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      {label && (
        <label htmlFor={id} className="text-sm font-medium text-muted">
          {label}
        </label>
      )}
      <input
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={error ? true : undefined}
        className={cn(
          'h-11 w-full rounded-xl border bg-raised px-3 text-base text-content placeholder:text-muted/60',
          error ? 'border-danger' : 'border-subtle',
        )}
        {...props}
      />
      {error ? (
        <p className="text-xs text-danger">{error}</p>
      ) : hint ? (
        <p className="text-xs text-muted">{hint}</p>
      ) : null}
    </div>
  )
}
