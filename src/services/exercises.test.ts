import { beforeEach, describe, expect, it } from 'vitest'

import { resetDatabase } from '@/test/seed'
import { db } from '@/db/database'
import { createExercise, setExerciseArchived, updateExercise } from './exercises'

beforeEach(async () => {
  await resetDatabase()
})

describe('exercise management', () => {
  it('creates an exercise with normalized fields', async () => {
    const exercise = await createExercise({
      name: '  Bench press  ',
      primaryMuscleGroup: 'Chest',
      secondaryMuscleGroups: ['Chest', 'Triceps'],
      exerciseType: 'weight-reps',
      defaultRestSeconds: 119.6,
      notes: '  Pause  ',
    })

    expect(exercise.name).toBe('Bench press')
    expect(exercise.secondaryMuscleGroups).toEqual(['Triceps'])
    expect(exercise.defaultRestSeconds).toBe(120)
    expect(exercise.notes).toBe('Pause')
    expect(exercise.archived).toBe(false)
    expect(await db.exercises.count()).toBe(1)
  })

  it('rejects an empty name and negative rest', async () => {
    await expect(
      createExercise({
        name: '   ',
        primaryMuscleGroup: 'Other',
        secondaryMuscleGroups: [],
        exerciseType: 'duration',
        defaultRestSeconds: 60,
        notes: '',
      }),
    ).rejects.toThrow('name is required')

    await expect(
      createExercise({
        name: 'Plank',
        primaryMuscleGroup: 'Abdominals',
        secondaryMuscleGroups: [],
        exerciseType: 'duration',
        defaultRestSeconds: -1,
        notes: '',
      }),
    ).rejects.toThrow('Rest time')
  })

  it('updates and archives an exercise without touching history records', async () => {
    const exercise = await createExercise({
      name: 'Squat',
      primaryMuscleGroup: 'Quadriceps',
      secondaryMuscleGroups: [],
      exerciseType: 'weight-reps',
      defaultRestSeconds: 180,
      notes: '',
    })

    await updateExercise(exercise.id, {
      name: 'Back squat',
      primaryMuscleGroup: 'Quadriceps',
      secondaryMuscleGroups: ['Glutes'],
      exerciseType: 'weight-reps',
      defaultRestSeconds: 150,
      notes: 'Depth over load',
    })
    let stored = await db.exercises.get(exercise.id)
    expect(stored).toMatchObject({
      name: 'Back squat',
      defaultRestSeconds: 150,
      secondaryMuscleGroups: ['Glutes'],
    })

    await setExerciseArchived(exercise.id, true)
    stored = await db.exercises.get(exercise.id)
    expect(stored?.archived).toBe(true)
  })
})
