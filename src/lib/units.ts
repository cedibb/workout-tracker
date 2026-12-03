import type { WeightUnit } from '@/types'

export const KG_PER_LB = 0.45359237

function round2(value: number): number {
  return Math.round(value * 100) / 100
}

export function toDisplayWeight(kg: number, unit: WeightUnit): number {
  return unit === 'lb' ? kg / KG_PER_LB : kg
}

/** Converts a user-entered weight into the canonical stored unit (kg). */
export function toKilograms(value: number, unit: WeightUnit): number {
  return round2(unit === 'lb' ? value * KG_PER_LB : value)
}

/** Volume is weight × reps; converting it uses the same factor as weights. */
export function toDisplayVolume(volume: number, unit: WeightUnit): number {
  return unit === 'lb' ? volume / KG_PER_LB : volume
}

export function roundWeightKg(kg: number): number {
  return round2(kg)
}

export function formatDecimal(value: number, maxFractionDigits = 1): string {
  return new Intl.NumberFormat(undefined, { maximumFractionDigits: maxFractionDigits }).format(
    value,
  )
}

export function formatWeight(kg: number | null, unit: WeightUnit, withUnit = true): string {
  if (kg === null || !Number.isFinite(kg)) return '—'
  const value = formatDecimal(toDisplayWeight(kg, unit))
  return withUnit ? `${value} ${unit}` : value
}

/** Parses user input that may use either a comma or a period as decimal separator. */
export function parseDecimalInput(raw: string): number | null {
  const normalized = raw.trim().replace(/\s/g, '').replace(',', '.')
  if (!normalized) return null
  const value = Number(normalized)
  return Number.isFinite(value) ? value : null
}
