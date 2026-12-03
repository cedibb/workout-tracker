import type { WorkoutExercise } from '@/types'

export function setGridColumns(exercise: WorkoutExercise): string {
  if (exercise.exerciseTypeSnapshot === 'weight-reps') {
    return 'grid-cols-[1.5rem_1fr_1fr_2.75rem]'
  }
  return 'grid-cols-[1.5rem_1fr_2.75rem]'
}
