import Dexie, { type EntityTable } from 'dexie'

import type {
  AppSettings,
  Exercise,
  Routine,
  RoutineExercise,
  WorkoutExercise,
  WorkoutSession,
  WorkoutSet,
} from '@/types'

export const DB_NAME = 'workout-tracker'

/** Bump together with a new `version(n).stores()/upgrade()` block. */
export const DB_VERSION = 1

export class WorkoutDatabase extends Dexie {
  exercises!: EntityTable<Exercise, 'id'>
  routines!: EntityTable<Routine, 'id'>
  routineExercises!: EntityTable<RoutineExercise, 'id'>
  workoutSessions!: EntityTable<WorkoutSession, 'id'>
  workoutExercises!: EntityTable<WorkoutExercise, 'id'>
  workoutSets!: EntityTable<WorkoutSet, 'id'>
  settings!: EntityTable<AppSettings, 'id'>

  constructor(name: string = DB_NAME) {
    super(name)

    this.version(1).stores({
      exercises: 'id, name, primaryMuscleGroup, updatedAt',
      routines: 'id, name, updatedAt',
      routineExercises: 'id, routineId, exerciseId, [routineId+position]',
      workoutSessions: 'id, startedAt, finishedAt, status, routineId',
      workoutExercises: 'id, sessionId, exerciseId, [sessionId+position]',
      workoutSets: 'id, workoutExerciseId, [workoutExerciseId+setNumber]',
      settings: 'id',
    })
  }
}

export const db = new WorkoutDatabase()
