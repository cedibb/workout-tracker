import { beforeEach, describe, expect, it } from 'vitest'

import { db } from '@/db/database'
import { resetDatabase } from '@/test/seed'
import { createExercise } from './exercises'
import {
  createRoutine,
  deleteRoutine,
  duplicateRoutine,
  getRoutineExercises,
  setRoutineArchived,
  updateRoutine,
} from './routines'
import { finishWorkout, startWorkout } from './workouts'

async function setupExercises() {
  const bench = await createExercise({
    name: 'Bench press',
    primaryMuscleGroup: 'Chest',
    secondaryMuscleGroups: [],
    exerciseType: 'weight-reps',
    defaultRestSeconds: 120,
    notes: '',
  })
  const row = await createExercise({
    name: 'Row',
    primaryMuscleGroup: 'Back',
    secondaryMuscleGroups: [],
    exerciseType: 'weight-reps',
    defaultRestSeconds: 90,
    notes: '',
  })
  return { bench, row }
}

beforeEach(async () => {
  await resetDatabase()
})

describe('routine management', () => {
  it('creates routines with ordered per-set targets', async () => {
    const { bench, row } = await setupExercises()
    const routineId = await createRoutine({
      name: 'Upper body',
      description: 'Push and pull',
      exercises: [
        {
          exerciseId: bench.id,
          restSeconds: 120,
          notes: 'Warm up',
          setTargets: [
            { reps: 8, weight: 60, duration: null },
            { reps: 6, weight: 65, duration: null },
          ],
        },
        {
          exerciseId: row.id,
          restSeconds: 90,
          notes: '',
          setTargets: [{ reps: 10, weight: 50, duration: null }],
        },
      ],
    })

    const items = await getRoutineExercises(routineId)
    expect(items.map((item) => item.exerciseId)).toEqual([bench.id, row.id])
    expect(items.map((item) => item.position)).toEqual([0, 1])
    expect(items[0]?.setTargets.map((target) => target.reps)).toEqual([8, 6])
  })

  it('replaces exercise configuration on update while keeping the routine id', async () => {
    const { bench, row } = await setupExercises()
    const routineId = await createRoutine({
      name: 'Full body',
      description: '',
      exercises: [
        {
          exerciseId: bench.id,
          restSeconds: 120,
          notes: '',
          setTargets: [{ reps: 8, weight: 60, duration: null }],
        },
      ],
    })

    await updateRoutine(routineId, {
      name: 'Full body v2',
      description: 'Updated',
      exercises: [
        {
          exerciseId: row.id,
          restSeconds: 75,
          notes: 'Strict',
          setTargets: [{ reps: 12, weight: 40, duration: null }],
        },
      ],
    })

    const routine = await db.routines.get(routineId)
    expect(routine?.name).toBe('Full body v2')
    const items = await getRoutineExercises(routineId)
    expect(items).toHaveLength(1)
    expect(items[0]).toMatchObject({ exerciseId: row.id, restSeconds: 75, position: 0 })
  })

  it('duplicates a routine with independent copies of targets', async () => {
    const { bench } = await setupExercises()
    const routineId = await createRoutine({
      name: 'Heavy day',
      description: 'Strength',
      exercises: [
        {
          exerciseId: bench.id,
          restSeconds: 180,
          notes: '',
          setTargets: [{ reps: 5, weight: 100, duration: null }],
        },
      ],
    })

    const copyId = await duplicateRoutine(routineId)
    expect(copyId).not.toBe(routineId)

    const copy = await db.routines.get(copyId)
    expect(copy?.name).toBe('Heavy day (copy)')

    const originalItems = await getRoutineExercises(routineId)
    const copyItems = await getRoutineExercises(copyId)
    expect(copyItems).toHaveLength(1)
    expect(copyItems[0]?.id).not.toBe(originalItems[0]?.id)
    expect(copyItems[0]?.setTargets).toEqual(originalItems[0]?.setTargets)

    copyItems[0]!.setTargets[0]!.weight = 120
    await db.routineExercises.put(copyItems[0]!)
    expect((await getRoutineExercises(routineId))[0]?.setTargets[0]?.weight).toBe(100)
  })

  it('archives and deletes routines without touching completed sessions', async () => {
    const { bench } = await setupExercises()
    const routineId = await createRoutine({
      name: 'Archive me',
      description: '',
      exercises: [
        {
          exerciseId: bench.id,
          restSeconds: 120,
          notes: '',
          setTargets: [{ reps: 8, weight: 60, duration: null }],
        },
      ],
    })
    const sessionId = await startWorkout(routineId)
    await finishWorkout(sessionId)

    await setRoutineArchived(routineId, true)
    expect((await db.routines.get(routineId))?.archived).toBe(true)

    await deleteRoutine(routineId)
    expect(await db.routines.get(routineId)).toBeUndefined()
    expect(await db.routineExercises.where('routineId').equals(routineId).count()).toBe(0)

    const session = await db.workoutSessions.get(sessionId)
    expect(session?.routineName).toBe('Archive me')
    expect(await db.workoutSets.count()).toBe(1)
  })
})
