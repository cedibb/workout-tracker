import type {
  ExerciseType,
  SetTarget,
  WeightUnit,
  WorkoutExercise,
  WorkoutSet,
} from '@/types'
import { formatClock } from './date'
import { formatWeight } from './units'

export const APP_ID = 'workout-tracker'

export function formatPreviousPerformance(
  exercise: WorkoutExercise,
  sets: WorkoutSet[],
  unit: WeightUnit,
): string | null {
  const completed = sets.filter((set) => set.completed)
  if (completed.length === 0) return null

  if (exercise.exerciseTypeSnapshot === 'weight-reps') {
    const weights = completed.map((set) => set.actualWeight).filter((value): value is number => value !== null && value > 0)
    const reps = completed.map((set) => set.actualReps).filter((value): value is number => value !== null)
    if (weights.length === 0 || reps.length === 0) return null
    const topWeight = Math.max(...weights)
    const maxReps = Math.max(...reps)
    const uniformReps = reps.every((value) => value === reps[0])
    return `${uniformReps ? `${completed.length} × ${maxReps}` : `${completed.length} sets · top ${maxReps} reps`} @ ${formatWeight(topWeight, unit)}`
  }

  if (exercise.exerciseTypeSnapshot === 'bodyweight-reps') {
    const reps = completed.map((set) => set.actualReps).filter((value): value is number => value !== null)
    if (reps.length === 0) return null
    const maxReps = Math.max(...reps)
    const uniformReps = reps.every((value) => value === reps[0])
    return `${uniformReps ? `${completed.length} × ${maxReps}` : `${completed.length} sets · top ${maxReps}`} reps`
  }

  const durations = completed
    .map((set) => set.actualDuration)
    .filter((value): value is number => value !== null && value > 0)
  if (durations.length === 0) return null
  const maxDuration = Math.max(...durations)
  const uniform = durations.every((value) => value === durations[0])
  return `${completed.length} × ${formatClock(maxDuration * 1000)}${uniform ? '' : ' max'}`
}

export function formatTargets(
  exerciseType: ExerciseType,
  targets: SetTarget[],
  unit: WeightUnit,
): string {
  if (targets.length === 0) return 'No sets'
  const count = targets.length

  if (exerciseType === 'weight-reps') {
    const reps = targets.map((target) => target.reps)
    const weights = targets.map((target) => target.weight)
    const uniformReps = reps.every((value) => value === reps[0])
    const uniformWeight = weights.every((value) => value === weights[0])
    const repsLabel = uniformReps ? String(reps[0] ?? '–') : 'varying'
    const weightLabel =
      uniformWeight && weights[0] !== null ? ` @ ${formatWeight(weights[0], unit)}` : ''
    return `${count} × ${repsLabel}${weightLabel}`
  }

  if (exerciseType === 'bodyweight-reps') {
    const reps = targets.map((target) => target.reps)
    const uniform = reps.every((value) => value === reps[0])
    return `${count} × ${uniform ? String(reps[0] ?? '–') : 'varying'} reps`
  }

  const durations = targets.map((target) => target.duration)
  const uniform = durations.every((value) => value === durations[0])
  return `${count} × ${formatClock((durations[0] ?? 0) * 1000)}${uniform ? '' : ' varying'}`
}
