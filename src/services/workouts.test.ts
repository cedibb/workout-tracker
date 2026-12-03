import { beforeEach, describe, expect, it } from 'vitest'

import { db } from '@/db/database'
import { sessionTotals } from '@/lib/analytics'
import { resetDatabase } from '@/test/seed'
import type { SetTarget } from '@/types'
import { createExercise } from './exercises'
import { createRoutine, updateRoutine } from './routines'
import {
  addExerciseToWorkout,
  addSet,
  deleteSession,
  finishWorkout,
  getLastPerformance,
  removeLastSet,
  setExerciseSkipped,
  setSetCompleted,
  startWorkout,
  updateSetValues,
} from './workouts'

const targets = (reps: number[], weight: number): SetTarget[] =>
  reps.map((value) => ({ reps: value, weight, duration: null }))

async function setup() {
  const bench = await createExercise({
    name: 'Bench press',
    primaryMuscleGroup: 'Chest',
    secondaryMuscleGroups: [],
    exerciseType: 'weight-reps',
    defaultRestSeconds: 120,
    notes: '',
  })
  const curl = await createExercise({
    name: 'Biceps curl',
    primaryMuscleGroup: 'Biceps',
    secondaryMuscleGroups: [],
    exerciseType: 'weight-reps',
    defaultRestSeconds: 60,
    notes: '',
  })
  const routineId = await createRoutine({
    name: 'Upper A',
    description: '',
    exercises: [
      { exerciseId: bench.id, restSeconds: 120, notes: '', setTargets: targets([8, 8, 6], 60) },
    ],
  })
  return { bench, curl, routineId }
}

async function loadSets(sessionId: string) {
  const exercises = await db.workoutExercises.where('sessionId').equals(sessionId).toArray()
  const sets = await db.workoutSets
    .where('workoutExerciseId')
    .equals(exercises[0]!.id)
    .sortBy('setNumber')
  return { exercises, sets }
}

beforeEach(async () => {
  await resetDatabase()
})

describe('starting a workout', () => {
  it('snapshots the routine and prepopulates targets', async () => {
    const { routineId } = await setup()
    const sessionId = await startWorkout(routineId)

    const session = await db.workoutSessions.get(sessionId)
    expect(session?.status).toBe('active')
    expect(session?.routineName).toBe('Upper A')
    expect(session?.finishedAt).toBeNull()

    const { exercises, sets } = await loadSets(sessionId)
    expect(exercises).toHaveLength(1)
    expect(exercises[0]).toMatchObject({
      exerciseName: 'Bench press',
      muscleGroupSnapshot: 'Chest',
      exerciseTypeSnapshot: 'weight-reps',
      restSeconds: 120,
      skipped: false,
    })
    expect(sets).toHaveLength(3)
    expect(sets.map((set) => set.actualReps)).toEqual([8, 8, 6])
    expect(sets.every((set) => set.actualWeight === 60 && !set.completed)).toBe(true)
  })

  it('rejects routines without exercises', async () => {
    const routineId = 'empty-routine'
    await db.routines.add({
      id: routineId,
      name: 'Empty',
      description: '',
      createdAt: Date.now(),
      updatedAt: Date.now(),
      archived: false,
    })
    await expect(startWorkout(routineId)).rejects.toThrow('no exercises')
  })
})

describe('recording and finishing', () => {
  it('stores completions and keeps history intact after routine edits', async () => {
    const { bench, routineId } = await setup()
    const sessionId = await startWorkout(routineId)
    const { exercises, sets } = await loadSets(sessionId)

    await updateSetValues(sets[0]!.id, { actualWeight: 62.5, actualReps: 8 })
    await setSetCompleted(sets[0]!.id, true)
    await setSetCompleted(sets[1]!.id, true)
    await finishWorkout(sessionId, 'Felt strong')

    const finished = await db.workoutSessions.get(sessionId)
    expect(finished?.status).toBe('completed')
    expect(finished?.finishedAt).not.toBeNull()
    expect(finished?.notes).toBe('Felt strong')

    await updateRoutine(routineId, {
      name: 'Upper A v2',
      description: 'Changed',
      exercises: [
        {
          exerciseId: bench.id,
          restSeconds: 60,
          notes: 'new notes',
          setTargets: targets([10, 10, 10], 80),
        },
      ],
    })

    const historySets = await db.workoutSets
      .where('workoutExerciseId')
      .equals(exercises[0]!.id)
      .sortBy('setNumber')
    expect(historySets).toHaveLength(3)
    expect(historySets[0]).toMatchObject({ targetReps: 8, actualWeight: 62.5, completed: true })
    expect(historySets[2]).toMatchObject({ targetReps: 6, completed: false })

    const sessionAfter = await db.workoutSessions.get(sessionId)
    expect(sessionAfter?.routineName).toBe('Upper A')

    const previous = await getLastPerformance(bench.id)
    expect(previous?.sets).toHaveLength(2)

    const secondSession = await startWorkout(routineId)
    const { sets: secondSets } = await loadSets(secondSession)
    expect(secondSets.map((set) => set.actualWeight)).toEqual([62.5, 60, 80])
    expect(secondSets.map((set) => set.actualReps)).toEqual([8, 8, 10])
  })

  it('allows undoing completion', async () => {
    const { routineId } = await setup()
    const sessionId = await startWorkout(routineId)
    const { sets } = await loadSets(sessionId)

    await setSetCompleted(sets[0]!.id, true)
    expect((await db.workoutSets.get(sets[0]!.id))?.completedAt).not.toBeNull()

    await setSetCompleted(sets[0]!.id, false)
    const undone = await db.workoutSets.get(sets[0]!.id)
    expect(undone?.completed).toBe(false)
    expect(undone?.completedAt).toBeNull()

    await finishWorkout(sessionId)
    expect((await db.workoutSessions.get(sessionId))?.status).toBe('completed')
  })
})

describe('editing a session', () => {
  it('adds and removes sets', async () => {
    const { routineId } = await setup()
    const sessionId = await startWorkout(routineId)
    const { exercises, sets } = await loadSets(sessionId)
    const workoutExerciseId = exercises[0]!.id

    await removeLastSet(workoutExerciseId)
    let current = await db.workoutSets
      .where('workoutExerciseId')
      .equals(workoutExerciseId)
      .sortBy('setNumber')
    expect(current.map((set) => set.setNumber)).toEqual([1, 2])

    await addSet(workoutExerciseId)
    current = await db.workoutSets
      .where('workoutExerciseId')
      .equals(workoutExerciseId)
      .sortBy('setNumber')
    expect(current.map((set) => set.setNumber)).toEqual([1, 2, 3])
    expect(current[2]?.actualReps).toBe(sets[1]?.actualReps)
  })

  it('skips and unskips exercises', async () => {
    const { routineId } = await setup()
    const sessionId = await startWorkout(routineId)
    const { exercises } = await loadSets(sessionId)

    await setExerciseSkipped(exercises[0]!.id, true)
    expect((await db.workoutExercises.get(exercises[0]!.id))?.skipped).toBe(true)
    await setExerciseSkipped(exercises[0]!.id, false)
    expect((await db.workoutExercises.get(exercises[0]!.id))?.skipped).toBe(false)
  })

  it('does not count sets from skipped exercises once finished', async () => {
    const { routineId } = await setup()
    const sessionId = await startWorkout(routineId)
    const { exercises, sets } = await loadSets(sessionId)
    await setSetCompleted(sets[0]!.id, true)
    await setExerciseSkipped(exercises[0]!.id, true)
    await finishWorkout(sessionId)

    const sessions = await db.workoutSessions.toArray()
    const workoutExercises = await db.workoutExercises.toArray()
    const workoutSets = await db.workoutSets.toArray()
    const totals = sessionTotals(
      { sessions, exercises: workoutExercises, sets: workoutSets },
      sessionId,
    )
    expect(totals.completedSets).toBe(0)
    expect(totals.totalSets).toBe(0)
    expect(totals.totalExercises).toBe(0)
    expect(totals.volume).toBe(0)
  })

  it('adds unplanned exercises with defaults', async () => {
    const { routineId, curl } = await setup()
    const sessionId = await startWorkout(routineId)

    await addExerciseToWorkout(sessionId, curl.id)
    const added = await db.workoutExercises
      .where('sessionId')
      .equals(sessionId)
      .filter((exercise) => exercise.exerciseId === curl.id)
      .first()
    expect(added).toBeTruthy()
    expect(added?.position).toBe(1)

    const addedSets = await db.workoutSets
      .where('workoutExerciseId')
      .equals(added!.id)
      .toArray()
    expect(addedSets).toHaveLength(1)
    expect(addedSets[0]?.completed).toBe(false)
  })

  it('deletes a session with its children only', async () => {
    const { routineId } = await setup()
    const sessionId = await startWorkout(routineId)
    await finishWorkout(sessionId)

    await deleteSession(sessionId)

    expect(await db.workoutSessions.count()).toBe(0)
    expect(await db.workoutExercises.count()).toBe(0)
    expect(await db.workoutSets.count()).toBe(0)
    expect(await db.routines.count()).toBe(1)
    expect(await db.exercises.count()).toBe(2)
  })
})
