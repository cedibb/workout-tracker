import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'

import { prepareTimerAudio, triggerRestComplete } from '@/lib/feedback'
import { RestTimerContext, type RestTimerApi, type RestTimerState } from './restTimerContext'
import { useSettings } from './settingsContext'

const STORAGE_KEY = 'workout-tracker.rest-timer'

const IDLE_STATE: RestTimerState = {
  status: 'idle',
  durationMs: 0,
  endsAt: null,
  remainingMs: 0,
  label: '',
}

function loadState(): RestTimerState {
  if (typeof localStorage === 'undefined') return IDLE_STATE
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return IDLE_STATE
    const parsed = JSON.parse(raw) as Partial<RestTimerState> | null
    if (!parsed || typeof parsed !== 'object') return IDLE_STATE
    if (
      parsed.status !== 'running' &&
      parsed.status !== 'paused' &&
      parsed.status !== 'finished'
    ) {
      return IDLE_STATE
    }
    return {
      status: parsed.status,
      durationMs: typeof parsed.durationMs === 'number' ? parsed.durationMs : 0,
      endsAt: typeof parsed.endsAt === 'number' ? parsed.endsAt : null,
      remainingMs: typeof parsed.remainingMs === 'number' ? parsed.remainingMs : 0,
      label: typeof parsed.label === 'string' ? parsed.label : '',
    }
  } catch {
    return IDLE_STATE
  }
}

export function RestTimerProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<RestTimerState>(loadState)
  const [now, setNow] = useState(() => Date.now())
  const { settings } = useSettings()

  const remainingMs =
    state.status === 'running' && state.endsAt !== null
      ? Math.max(0, state.endsAt - now)
      : state.remainingMs

  useEffect(() => {
    if (state.status !== 'running') return
    setNow(Date.now())
    const interval = window.setInterval(() => setNow(Date.now()), 250)
    return () => window.clearInterval(interval)
  }, [state.status])

  useEffect(() => {
    if (state.status === 'running' && state.endsAt !== null && state.endsAt <= now) {
      setState((previous) => ({
        ...previous,
        status: 'finished',
        endsAt: null,
        remainingMs: 0,
      }))
      triggerRestComplete(settings.timerSoundEnabled, settings.vibrationEnabled)
    }
  }, [now, state.status, state.endsAt, settings.timerSoundEnabled, settings.vibrationEnabled])

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
    } catch {
      // Storage can be unavailable in private modes; the timer still works in memory.
    }
  }, [state])

  useEffect(() => {
    if (state.status !== 'finished') return
    const timeout = window.setTimeout(() => setState(IDLE_STATE), 8000)
    return () => window.clearTimeout(timeout)
  }, [state.status])

  const start = useCallback((seconds: number, label = '') => {
    prepareTimerAudio()
    const durationMs = Math.max(1, Math.round(seconds)) * 1000
    setState({
      status: 'running',
      durationMs,
      endsAt: Date.now() + durationMs,
      remainingMs: durationMs,
      label,
    })
  }, [])

  const pause = useCallback(() => {
    setState((previous) => {
      if (previous.status !== 'running' || previous.endsAt === null) return previous
      return {
        ...previous,
        status: 'paused',
        endsAt: null,
        remainingMs: Math.max(0, previous.endsAt - Date.now()),
      }
    })
  }, [])

  const resume = useCallback(() => {
    setState((previous) => {
      if (previous.status !== 'paused') return previous
      return {
        ...previous,
        status: 'running',
        endsAt: Date.now() + Math.max(0, previous.remainingMs),
      }
    })
  }, [])

  const addSeconds = useCallback((seconds: number) => {
    const delta = Math.round(seconds) * 1000
    setState((previous) => {
      if (previous.status === 'running' && previous.endsAt !== null) {
        return { ...previous, endsAt: Math.max(Date.now(), previous.endsAt + delta) }
      }
      if (previous.status === 'paused') {
        return { ...previous, remainingMs: Math.max(0, previous.remainingMs + delta) }
      }
      return previous
    })
  }, [])

  const restart = useCallback(() => {
    setState((previous) => {
      if (previous.durationMs <= 0) return previous
      return {
        ...previous,
        status: 'running',
        endsAt: Date.now() + previous.durationMs,
        remainingMs: previous.durationMs,
      }
    })
  }, [])

  const stop = useCallback(() => setState(IDLE_STATE), [])

  const value = useMemo<RestTimerApi>(
    () => ({
      state,
      remainingMs,
      progress:
        state.durationMs > 0
          ? Math.min(1, Math.max(0, 1 - remainingMs / state.durationMs))
          : state.status === 'finished'
            ? 1
            : 0,
      start,
      pause,
      resume,
      addSeconds,
      restart,
      stop,
    }),
    [state, remainingMs, start, pause, resume, addSeconds, restart, stop],
  )

  return <RestTimerContext.Provider value={value}>{children}</RestTimerContext.Provider>
}
