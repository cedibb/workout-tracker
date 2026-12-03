import { beforeEach, describe, expect, it } from 'vitest'

import { DB_VERSION, db } from '@/db/database'
import { resetDatabase } from '@/test/seed'
import type { BackupFile } from './backup'
import { createExercise } from './exercises'
import { buildImportPreview, importLibrary } from './importLibrary'
import { createRoutine } from './routines'
import { startWorkout } from './workouts'

const at = Date.UTC(2026, 0, 5, 10, 0, 0)

function exercise(
  id: string,
  name: string,
  muscle: 'Chest' | 'Back' | 'Triceps' = 'Chest',
  type: 'weight-reps' | 'bodyweight-reps' = 'weight-reps',
) {
  return {
    id,
    name,
    primaryMuscleGroup: muscle,
    secondaryMuscleGroups: [],
    exerciseType: type,
    defaultRestSeconds: 90,
    notes: '',
    createdAt: at,
    updatedAt: at,
    archived: false,
  }
}

function routineFile(): BackupFile {
  return {
    app: 'workout-tracker',
    schemaVersion: DB_VERSION,
    exportedAt: new Date(at).toISOString(),
    data: {
      exercises: [
        exercise('f-bench', 'Bench press'),
        exercise('f-row', 'Cable row', 'Back'),
        exercise('f-pullup', 'Pull-ups', 'Back', 'bodyweight-reps'),
      ],
      routines: [
        {
          id: 'f-routine-a',
          name: 'Workout A',
          description: 'Push',
          createdAt: at,
          updatedAt: at,
          archived: false,
        },
        {
          id: 'f-routine-b',
          name: 'Workout B',
          description: 'Pull',
          createdAt: at,
          updatedAt: at,
          archived: false,
        },
      ],
      routineExercises: [
        {
          id: 'f-item-1',
          routineId: 'f-routine-a',
          exerciseId: 'f-bench',
          position: 0,
          restSeconds: 120,
          notes: '',
          setTargets: [
            { reps: 8, weight: 60, duration: null },
            { reps: 8, weight: 60, duration: null },
          ],
        },
        {
          id: 'f-item-2',
          routineId: 'f-routine-b',
          exerciseId: 'f-row',
          position: 0,
          restSeconds: 90,
          notes: '',
          setTargets: [{ reps: 10, weight: 50, duration: null }],
        },
        {
          id: 'f-item-3',
          routineId: 'f-routine-b',
          exerciseId: 'f-pullup',
          position: 1,
          restSeconds: 90,
          notes: '',
          setTargets: [{ reps: 8, weight: null, duration: null }],
        },
      ],
      workoutSessions: [
        {
          id: 'f-session',
          routineId: 'f-routine-a',
          routineName: 'Workout A',
          startedAt: at,
          finishedAt: at + 3_600_000,
          durationSeconds: 3600,
          status: 'completed',
          notes: '',
        },
      ],
      workoutExercises: [],
      workoutSets: [],
      settings: [],
    },
  }
}

beforeEach(async () => {
  await resetDatabase()
})

describe('import preview', () => {
  it('lists everything when the database is empty', async () => {
    const preview = await buildImportPreview(routineFile())
    expect(preview.routinesToAdd).toEqual(['Workout A', 'Workout B'])
    expect(preview.exercisesToAdd).toHaveLength(3)
    expect(preview.routinesSkipped).toHaveLength(0)
    expect(preview.exercisesSkipped).toHaveLength(0)
    expect(preview.ignoredSessions).toBe(1)
  })

  it('skips names that already exist, ignoring case and spacing', async () => {
    await createExercise({
      name: '  bench PRESS ',
      primaryMuscleGroup: 'Chest',
      secondaryMuscleGroups: [],
      exerciseType: 'weight-reps',
      defaultRestSeconds: 90,
      notes: '',
    })
    const preview = await buildImportPreview(routineFile())
    expect(preview.exercisesToAdd).toEqual(['Cable row', 'Pull-ups'])
    expect(preview.exercisesSkipped).toEqual(['Bench press'])
  })
})

describe('importing', () => {
  it('adds routines with fresh ids and resolvable references', async () => {
    const preview = await buildImportPreview(routineFile())
    const result = await importLibrary(preview)

    expect(result).toEqual({
      addedRoutines: 2,
      skippedRoutines: 0,
      addedExercises: 3,
      skippedExercises: 0,
    })

    const routines = await db.routines.toArray()
    expect(routines.map((routine) => routine.name).sort()).toEqual(['Workout A', 'Workout B'])
    expect(routines.every((routine) => !routine.id.startsWith('f-'))).toBe(true)

    const exerciseIds = new Set((await db.exercises.toArray()).map((item) => item.id))
    const items = await db.routineExercises.toArray()
    expect(items).toHaveLength(3)
    expect(items.every((item) => exerciseIds.has(item.exerciseId))).toBe(true)
    expect(items.every((item) => !item.id.startsWith('f-'))).toBe(true)

    const workoutA = routines.find((routine) => routine.name === 'Workout A')!
    const sessionId = await startWorkout(workoutA.id)
    const workoutExercises = await db.workoutExercises
      .where('sessionId')
      .equals(sessionId)
      .toArray()
    expect(workoutExercises).toHaveLength(1)
    const sets = await db.workoutSets
      .where('workoutExerciseId')
      .equals(workoutExercises[0]!.id)
      .toArray()
    expect(sets).toHaveLength(2)
    expect(sets.every((set) => set.targetWeight === 60 && set.targetReps === 8)).toBe(true)
  })

  it('never imports workout history', async () => {
    await importLibrary(await buildImportPreview(routineFile()))
    expect(await db.workoutSessions.count()).toBe(0)
    expect(await db.workoutExercises.count()).toBe(0)
    expect(await db.workoutSets.count()).toBe(0)
  })

  it('reuses the local exercise when only the name matches', async () => {
    const local = await createExercise({
      name: 'Bench press',
      primaryMuscleGroup: 'Chest',
      secondaryMuscleGroups: ['Triceps'],
      exerciseType: 'weight-reps',
      defaultRestSeconds: 60,
      notes: 'Local notes',
    })

    const result = await importLibrary(await buildImportPreview(routineFile()))
    expect(result.skippedExercises).toBe(1)
    expect(result.addedExercises).toBe(2)

    const workoutA = (await db.routines.toArray()).find((r) => r.name === 'Workout A')!
    const item = await db.routineExercises.where('routineId').equals(workoutA.id).first()
    expect(item?.exerciseId).toBe(local.id)

    const stored = await db.exercises.get(local.id)
    expect(stored).toMatchObject({ defaultRestSeconds: 60, notes: 'Local notes' })
    expect(await db.exercises.count()).toBe(3)
  })

  it('keeps an existing routine with the same name untouched', async () => {
    const localExercise = await createExercise({
      name: 'Squat',
      primaryMuscleGroup: 'Quadriceps',
      secondaryMuscleGroups: [],
      exerciseType: 'weight-reps',
      defaultRestSeconds: 180,
      notes: '',
    })
    const localRoutineId = await createRoutine({
      name: 'workout a',
      description: 'Mine',
      exercises: [
        {
          exerciseId: localExercise.id,
          restSeconds: 180,
          notes: '',
          setTargets: [{ reps: 5, weight: 100, duration: null }],
        },
      ],
    })

    const result = await importLibrary(await buildImportPreview(routineFile()))
    expect(result.skippedRoutines).toBe(1)
    expect(result.addedRoutines).toBe(1)
    expect(result.addedExercises).toBe(3)

    const kept = await db.routines.get(localRoutineId)
    expect(kept?.description).toBe('Mine')
    const keptItems = await db.routineExercises
      .where('routineId')
      .equals(localRoutineId)
      .toArray()
    expect(keptItems).toHaveLength(1)
    expect(keptItems[0]?.exerciseId).toBe(localExercise.id)
  })

  it('is idempotent: importing the same file twice adds nothing the second time', async () => {
    await importLibrary(await buildImportPreview(routineFile()))
    const second = await importLibrary(await buildImportPreview(routineFile()))
    expect(second).toEqual({
      addedRoutines: 0,
      skippedRoutines: 2,
      addedExercises: 0,
      skippedExercises: 3,
    })
    expect(await db.routines.count()).toBe(2)
    expect(await db.exercises.count()).toBe(3)
    expect(await db.routineExercises.count()).toBe(3)
  })

  it('writes nothing when a routine references a missing exercise', async () => {
    const broken = routineFile()
    // Keep the routine item but drop the exercise it points at.
    broken.data.exercises = broken.data.exercises.filter((item) => item.id !== 'f-row')

    const preview = await buildImportPreview(broken)
    await expect(importLibrary(preview)).rejects.toThrow(/missing from the file/)

    expect(await db.exercises.count()).toBe(0)
    expect(await db.routines.count()).toBe(0)
    expect(await db.routineExercises.count()).toBe(0)
  })
})
