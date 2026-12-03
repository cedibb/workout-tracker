import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { formatClock } from '@/lib/date'
import { DEFAULT_SETTINGS } from '@/types'
import { RestTimerProvider } from './RestTimerProvider'
import { useRestTimer } from './restTimerContext'
import { SettingsContext } from './settingsContext'

const STORAGE_KEY = 'workout-tracker.rest-timer'

function Harness() {
  const { state, remainingMs, start, pause, resume, addSeconds, restart, stop } = useRestTimer()
  return (
    <div>
      <span data-testid="status">{state.status}</span>
      <span data-testid="remaining">{formatClock(remainingMs)}</span>
      <span data-testid="label">{state.label}</span>
      <button type="button" onClick={() => start(60, 'Bench press')}>
        start
      </button>
      <button type="button" onClick={() => start(90, 'Squat')}>
        start-90
      </button>
      <button type="button" onClick={pause}>
        pause
      </button>
      <button type="button" onClick={resume}>
        resume
      </button>
      <button type="button" onClick={() => addSeconds(15)}>
        add
      </button>
      <button type="button" onClick={() => addSeconds(-15)}>
        subtract
      </button>
      <button type="button" onClick={restart}>
        restart
      </button>
      <button type="button" onClick={stop}>
        stop
      </button>
    </div>
  )
}

function renderTimer() {
  return render(
    <SettingsContext.Provider
      value={{
        settings: { ...DEFAULT_SETTINGS, timerSoundEnabled: false, vibrationEnabled: false },
        loaded: true,
        update: async () => undefined,
      }}
    >
      <RestTimerProvider>
        <Harness />
      </RestTimerProvider>
    </SettingsContext.Provider>,
  )
}

function click(label: string) {
  fireEvent.click(screen.getByText(label))
}

beforeEach(() => {
  vi.useFakeTimers()
  localStorage.clear()
})

afterEach(() => {
  vi.useRealTimers()
})

describe('rest timer', () => {
  it('counts down, pauses and resumes from an absolute deadline', () => {
    renderTimer()

    click('start')
    expect(screen.getByTestId('status')).toHaveTextContent('running')
    expect(screen.getByTestId('remaining')).toHaveTextContent('01:00')
    expect(screen.getByTestId('label')).toHaveTextContent('Bench press')

    act(() => {
      vi.advanceTimersByTime(10_000)
    })
    expect(screen.getByTestId('remaining')).toHaveTextContent('00:50')

    click('pause')
    expect(screen.getByTestId('status')).toHaveTextContent('paused')
    act(() => {
      vi.advanceTimersByTime(5_000)
    })
    expect(screen.getByTestId('remaining')).toHaveTextContent('00:50')

    click('resume')
    act(() => {
      vi.advanceTimersByTime(50_000)
    })
    expect(screen.getByTestId('status')).toHaveTextContent('finished')
    expect(screen.getByTestId('remaining')).toHaveTextContent('00:00')
  })

  it('adds and subtracts time, restarts, and only runs one timer', () => {
    renderTimer()

    click('start')
    click('add')
    expect(screen.getByTestId('remaining')).toHaveTextContent('01:15')

    click('start-90')
    expect(screen.getByTestId('remaining')).toHaveTextContent('01:30')

    click('subtract')
    expect(screen.getByTestId('remaining')).toHaveTextContent('01:15')

    act(() => {
      vi.advanceTimersByTime(20_000)
    })
    click('restart')
    expect(screen.getByTestId('remaining')).toHaveTextContent('01:30')

    click('stop')
    expect(screen.getByTestId('status')).toHaveTextContent('idle')
  })

  it('persists state and restores a running timer after reload', () => {
    const first = renderTimer()
    click('start')

    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') as {
      status?: string
      endsAt?: number
    }
    expect(stored.status).toBe('running')
    expect(typeof stored.endsAt).toBe('number')
    first.unmount()

    act(() => {
      vi.advanceTimersByTime(15_000)
    })
    renderTimer()
    expect(screen.getByTestId('status')).toHaveTextContent('running')
    expect(screen.getByTestId('remaining')).toHaveTextContent('00:45')
  })

  it('dismisses a finished timer automatically', () => {
    renderTimer()
    click('start')
    act(() => {
      vi.advanceTimersByTime(60_000)
    })
    expect(screen.getByTestId('status')).toHaveTextContent('finished')
    act(() => {
      vi.advanceTimersByTime(8_000)
    })
    expect(screen.getByTestId('status')).toHaveTextContent('idle')
  })
})
