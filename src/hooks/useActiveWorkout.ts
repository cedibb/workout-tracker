import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo } from 'react'

import { db } from '@/db/database'
import type { WorkoutExercise, WorkoutSession, WorkoutSet } from '@/types'

export interface ActiveWorkoutData {
  session: WorkoutSession | null
  exercises: WorkoutExercise[]
  sets: WorkoutSet[]
  isLoading: boolean
}

export function useActiveWorkout(): ActiveWorkoutData {
  const session = useLiveQuery(
    () =>
      db.workoutSessions
        .where('status')
        .equals('active')
        .first()
        .then((result) => result ?? null),
    [],
  )

  const exercises = useLiveQuery(
    async () =>
      session
        ? db.workoutExercises.where('sessionId').equals(session.id).sortBy('position')
        : [],
    [session?.id],
  )

  const exerciseIds = useMemo(
    () => (exercises ?? []).map((exercise) => exercise.id),
    [exercises],
  )
  const exerciseKey = exerciseIds.join(',')

  const sets = useLiveQuery<WorkoutSet[]>(
    () =>
      exerciseKey
        ? db.workoutSets.where('workoutExerciseId').anyOf(exerciseIds).toArray()
        : Promise.resolve([]),
    [exerciseKey],
  )

  return {
    session: session ?? null,
    exercises: exercises ?? [],
    sets: sets ?? [],
    isLoading: session === undefined || exercises === undefined || sets === undefined,
  }
}
