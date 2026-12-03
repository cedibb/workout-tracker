import { describe, expect, it } from 'vitest'

import {
  formatClock,
  formatDuration,
  formatElapsed,
  fromDateInput,
  startOfMonth,
  startOfWeek,
  toDayKey,
} from './date'

describe('date helpers', () => {
  it('starts weeks on Monday', () => {
    const sunday = new Date(2026, 0, 4, 15, 30).getTime()
    expect(toDayKey(startOfWeek(sunday))).toBe('2025-12-29')
    const monday = new Date(2026, 0, 5, 0, 1).getTime()
    expect(toDayKey(startOfWeek(monday))).toBe('2026-01-05')
  })

  it('starts months at midnight on the first day', () => {
    const middle = new Date(2026, 5, 17, 23, 45).getTime()
    expect(toDayKey(startOfMonth(middle))).toBe('2026-06-01')
  })

  it('formats clock values for the rest timer', () => {
    expect(formatClock(65_000)).toBe('01:05')
    expect(formatClock(0)).toBe('00:00')
    expect(formatClock(-5_000)).toBe('00:00')
    expect(formatClock(3_600_000)).toBe('60:00')
  })

  it('formats elapsed workout time', () => {
    expect(formatElapsed(65_000)).toBe('01:05')
    expect(formatElapsed(3_725_000)).toBe('1:02:05')
  })

  it('formats durations compactly', () => {
    expect(formatDuration(59)).toBe('59s')
    expect(formatDuration(120)).toBe('2m')
    expect(formatDuration(62)).toBe('1m 2s')
    expect(formatDuration(3660)).toBe('1h 01m')
  })

  it('round-trips date inputs', () => {
    const start = fromDateInput('2026-03-04')
    expect(start).not.toBeNull()
    expect(toDayKey(start as number)).toBe('2026-03-04')
    const end = fromDateInput('2026-03-04', true)
    expect(end).not.toBeNull()
    expect(toDayKey(end as number)).toBe('2026-03-04')
    expect(fromDateInput('')).toBeNull()
  })
})
