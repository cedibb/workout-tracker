import { createExercise } from '@/services/exercises'
import { createRoutine } from '@/services/routines'
import { finishWorkout, setSetCompleted, startWorkout } from '@/services/workouts'
import { db } from '@/db/database'

export interface SeededWorkout {
  exerciseId: string
  routineId: string
  sessionId: string
}

export async function seedWorkout(): Promise<SeededWorkout> {
  const exercise = await createExercise({
    name: 'Bench press',
    primaryMuscleGroup: 'Chest',
    secondaryMuscleGroups: ['Triceps'],
    exerciseType: 'weight-reps',
    defaultRestSeconds: 120,
    notes: 'Pause on chest',
  })
  const routineId = await createRoutine({
    name: 'Upper body',
    description: 'Push day',
    exercises: [
      {
        exerciseId: exercise.id,
        restSeconds: 120,
        notes: '',
        setTargets: [
          { reps: 8, weight: 60, duration: null },
          { reps: 8, weight: 60, duration: null },
        ],
      },
    ],
  })
  const sessionId = await startWorkout(routineId)
  const workoutExercises = await db.workoutExercises
    .where('sessionId')
    .equals(sessionId)
    .toArray()
  const sets = await db.workoutSets
    .where('workoutExerciseId')
    .equals(workoutExercises[0]!.id)
    .sortBy('setNumber')
  await setSetCompleted(sets[0]!.id, true)
  await finishWorkout(sessionId, 'Solid session')
  return { exerciseId: exercise.id, routineId, sessionId }
}

export async function resetDatabase(): Promise<void> {
  await db.delete()
  await db.open()
}
