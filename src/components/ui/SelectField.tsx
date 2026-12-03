import { ChevronDown } from 'lucide-react'
import { useId, type SelectHTMLAttributes } from 'react'

import { cn } from '@/lib/cn'

export interface SelectOption {
  value: string
  label: string
}

export interface SelectFieldProps
  extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'onChange' | 'value' | 'id'> {
  label?: string
  value: string
  onChange: (value: string) => void
  options: SelectOption[]
  hint?: string
  className?: string
}

export function SelectField({
  label,
  value,
  onChange,
  options,
  hint,
  className,
  ...props
}: SelectFieldProps) {
  const id = useId()
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      {label && (
        <label htmlFor={id} className="text-sm font-medium text-muted">
          {label}
        </label>
      )}
      <div className="relative">
        <select
          id={id}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className="h-11 w-full appearance-none rounded-xl border border-subtle bg-raised px-3 pr-9 text-base text-content"
          {...props}
        >
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <ChevronDown
          size={16}
          className="pointer-events-none absolute inset-y-0 right-3 my-auto text-muted"
        />
      </div>
      {hint && <p className="text-xs text-muted">{hint}</p>}
    </div>
  )
}
