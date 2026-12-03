import { Pause, Play, RotateCcw, X } from 'lucide-react'
import type { ReactNode } from 'react'

import { useRestTimer } from '@/hooks/restTimerContext'
import { cn } from '@/lib/cn'
import { formatClock } from '@/lib/date'

export function RestTimerBar() {
  const { state, remainingMs, progress, pause, resume, addSeconds, restart, stop } = useRestTimer()

  if (state.status === 'idle') return null

  const finished = state.status === 'finished'

  return (
    <div className="fixed inset-x-0 bottom-0 z-30 pb-safe">
      <div className="mx-auto max-w-2xl border-t border-subtle bg-surface px-3 pt-2 pb-2 shadow-[0_-8px_24px_rgba(0,0,0,0.35)]">
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline justify-between gap-3">
              <p className="truncate text-xs text-muted">{state.label || 'Rest timer'}</p>
              <p
                className={cn(
                  'font-mono text-xl font-semibold tabular-nums',
                  finished ? 'text-accent' : 'text-content',
                )}
                aria-live="polite"
              >
                {finished ? 'Rest complete' : formatClock(remainingMs)}
              </p>
            </div>
            <div
              className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-subtle"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(progress * 100)}
              aria-label="Rest timer progress"
            >
              <div
                className="h-full rounded-full bg-accent transition-[width] duration-200"
                style={{ width: `${Math.round(progress * 100)}%` }}
              />
            </div>
          </div>
        </div>

        <div className="mt-2 flex items-center justify-center gap-1.5">
          <TimerButton label="Subtract 15 seconds" onClick={() => addSeconds(-15)} disabled={finished}>
            −15
          </TimerButton>
          <TimerButton label="Add 15 seconds" onClick={() => addSeconds(15)} disabled={finished}>
            +15
          </TimerButton>
          {state.status === 'running' ? (
            <TimerButton label="Pause timer" onClick={pause}>
              <Pause size={16} />
            </TimerButton>
          ) : (
            <TimerButton label="Resume timer" onClick={resume} disabled={finished}>
              <Play size={16} />
            </TimerButton>
          )}
          <TimerButton label="Restart timer" onClick={restart}>
            <RotateCcw size={16} />
          </TimerButton>
          <TimerButton label={finished ? 'Dismiss timer' : 'Skip rest'} onClick={stop}>
            <X size={16} />
          </TimerButton>
        </div>
      </div>
    </div>
  )
}

function TimerButton({
  children,
  label,
  onClick,
  disabled,
}: {
  children: ReactNode
  label: string
  onClick: () => void
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
      className="flex h-9 min-w-9 items-center justify-center rounded-lg border border-subtle px-2 text-xs font-medium text-muted hover:bg-raised hover:text-content disabled:opacity-40"
    >
      {children}
    </button>
  )
}
