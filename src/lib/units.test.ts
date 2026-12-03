import { describe, expect, it } from 'vitest'

import {
  formatWeight,
  parseDecimalInput,
  roundWeightKg,
  toDisplayVolume,
  toDisplayWeight,
  toKilograms,
} from './units'

describe('weight units', () => {
  it('converts kilograms to pounds and back without drift', () => {
    expect(toDisplayWeight(100, 'lb')).toBeCloseTo(220.462, 2)
    expect(toKilograms(toDisplayWeight(100, 'lb'), 'lb')).toBe(100)
  })

  it('keeps kilograms unchanged', () => {
    expect(toDisplayWeight(82.5, 'kg')).toBe(82.5)
    expect(toKilograms(82.5, 'kg')).toBe(82.5)
  })

  it('converts training volume with the same factor as weights', () => {
    expect(toDisplayVolume(480, 'kg')).toBe(480)
    expect(toDisplayVolume(480, 'lb')).toBeCloseTo(1058.2, 1)
  })

  it('rounds stored kilograms to two decimals', () => {
    expect(roundWeightKg(62.499999)).toBe(62.5)
    expect(toKilograms(135.5, 'lb')).toBe(61.46)
  })

  it('formats weights for display and input', () => {
    expect(formatWeight(null, 'kg')).toBe('—')
    expect(formatWeight(60, 'kg')).toBe('60 kg')
  })

  it('accepts comma and period decimal separators', () => {
    expect(parseDecimalInput('62,5')).toBe(62.5)
    expect(parseDecimalInput('62.5')).toBe(62.5)
    expect(parseDecimalInput(' 12 ')).toBe(12)
    expect(parseDecimalInput('')).toBeNull()
    expect(parseDecimalInput('abc')).toBeNull()
  })
})
