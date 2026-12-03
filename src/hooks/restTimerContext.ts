import { createContext, useContext } from 'react'

export type RestTimerStatus = 'idle' | 'running' | 'paused' | 'finished'

export interface RestTimerState {
  status: RestTimerStatus
  durationMs: number
  endsAt: number | null
  remainingMs: number
  label: string
}

export interface RestTimerApi {
  state: RestTimerState
  remainingMs: number
  /** 0 → no time elapsed, 1 → finished. */
  progress: number
  start: (seconds: number, label?: string) => void
  pause: () => void
  resume: () => void
  addSeconds: (seconds: number) => void
  restart: () => void
  stop: () => void
}

export const RestTimerContext = createContext<RestTimerApi | null>(null)

export function useRestTimer(): RestTimerApi {
  const value = useContext(RestTimerContext)
  if (!value) throw new Error('useRestTimer must be used inside RestTimerProvider')
  return value
}
