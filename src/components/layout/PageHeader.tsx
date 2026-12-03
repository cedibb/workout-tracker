import { ChevronLeft } from 'lucide-react'
import type { ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'

export interface PageHeaderProps {
  title: string
  subtitle?: string
  backTo?: string | 'back'
  actions?: ReactNode
  children?: ReactNode
}

export function PageHeader({ title, subtitle, backTo, actions, children }: PageHeaderProps) {
  const navigate = useNavigate()

  const goBack = () => {
    if (backTo === 'back' || backTo === undefined) {
      navigate(-1)
    } else {
      navigate(backTo)
    }
  }

  return (
    <header className="sticky top-0 z-20 border-b border-subtle bg-bg/95 pt-safe backdrop-blur">
      <div className="flex items-center gap-2 px-4 py-2.5">
        {backTo !== undefined && (
          <button
            type="button"
            onClick={goBack}
            aria-label="Back"
            className="-ml-2 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-muted hover:bg-raised hover:text-content"
          >
            <ChevronLeft size={22} />
          </button>
        )}
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-lg font-semibold text-content">{title}</h1>
          {subtitle && <p className="truncate text-xs text-muted">{subtitle}</p>}
        </div>
        {actions && <div className="flex shrink-0 items-center gap-1">{actions}</div>}
      </div>
      {children}
    </header>
  )
}
