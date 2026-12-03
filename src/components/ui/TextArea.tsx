import { useId, type TextareaHTMLAttributes } from 'react'

import { cn } from '@/lib/cn'

export interface TextAreaProps
  extends Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'onChange' | 'value' | 'id'> {
  label?: string
  value: string
  onChange: (value: string) => void
  hint?: string
}

export function TextArea({ label, value, onChange, hint, className, ...props }: TextAreaProps) {
  const id = useId()
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      {label && (
        <label htmlFor={id} className="text-sm font-medium text-muted">
          {label}
        </label>
      )}
      <textarea
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="min-h-20 w-full rounded-xl border border-subtle bg-raised px-3 py-2.5 text-base text-content placeholder:text-muted/60"
        {...props}
      />
      {hint && <p className="text-xs text-muted">{hint}</p>}
    </div>
  )
}
