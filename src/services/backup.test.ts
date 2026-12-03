import { beforeEach, describe, expect, it } from 'vitest'

import { DB_VERSION, db } from '@/db/database'
import { resetDatabase, seedWorkout } from '@/test/seed'
import { DEFAULT_SETTINGS } from '@/types'
import {
  BackupValidationError,
  clearAllData,
  exportBackup,
  importBackup,
  validateBackup,
} from './backup'
import { updateSettings } from './settings'

beforeEach(async () => {
  await resetDatabase()
})

describe('backup export', () => {
  it('includes every table, schema version and timestamp', async () => {
    await seedWorkout()
    await updateSettings({ weightUnit: 'lb', theme: 'light' })

    const backup = await exportBackup()
    expect(backup.app).toBe('workout-tracker')
    expect(backup.schemaVersion).toBe(DB_VERSION)
    expect(Number.isNaN(Date.parse(backup.exportedAt))).toBe(false)
    expect(backup.data.exercises).toHaveLength(1)
    expect(backup.data.routines).toHaveLength(1)
    expect(backup.data.routineExercises).toHaveLength(1)
    expect(backup.data.workoutSessions).toHaveLength(1)
    expect(backup.data.workoutExercises).toHaveLength(1)
    expect(backup.data.workoutSets).toHaveLength(2)
    expect(backup.data.settings[0]).toMatchObject({ weightUnit: 'lb', theme: 'light' })
  })
})

describe('backup validation', () => {
  it('accepts a round-tripped JSON backup', async () => {
    await seedWorkout()
    const backup = await exportBackup()
    const parsed = validateBackup(JSON.parse(JSON.stringify(backup)))
    expect(parsed.data.workoutSessions).toHaveLength(1)
  })

  it('rejects malformed or foreign files', async () => {
    expect(() => validateBackup(null)).toThrow(BackupValidationError)
    expect(() => validateBackup([])).toThrow(BackupValidationError)
    expect(() => validateBackup({ app: 'other-app', schemaVersion: 1 })).toThrow(
      /not exported by Workout Tracker/,
    )
  })

  it('rejects unsupported schema versions', async () => {
    const backup = await exportBackup()
    const future = { ...backup, schemaVersion: DB_VERSION + 1 }
    expect(() => validateBackup(future)).toThrow(/Unsupported backup schema version/)
  })

  it('rejects dangling references', async () => {
    await seedWorkout()
    const backup = await exportBackup()
    const broken = structuredClone(backup)
    broken.data.routineExercises[0]!.exerciseId = 'missing-exercise'
    expect(() => validateBackup(broken)).toThrow(/missing exerciseId/)

    const brokenSession = structuredClone(backup)
    brokenSession.data.workoutExercises[0]!.sessionId = 'missing-session'
    expect(() => validateBackup(brokenSession)).toThrow(/missing sessionId/)
  })

  it('rejects corrupted field types', async () => {
    await seedWorkout()
    const backup = await exportBackup()
    const corrupted = structuredClone(backup) as unknown as {
      data: { workoutSets: { completed: unknown }[] }
    }
    corrupted.data.workoutSets[0]!.completed = 'yes'
    expect(() => validateBackup(corrupted)).toThrow(/must be a boolean/)
  })
})

describe('restore', () => {
  it('replaces local data atomically', async () => {
    await seedWorkout()
    await updateSettings({ weightUnit: 'lb' })
    const backup = validateBackup(JSON.parse(JSON.stringify(await exportBackup())))

    await clearAllData()
    expect(await db.exercises.count()).toBe(0)
    expect(await db.workoutSessions.count()).toBe(0)

    await importBackup(backup)
    expect(await db.exercises.count()).toBe(1)
    expect(await db.routines.count()).toBe(1)
    expect(await db.workoutSessions.count()).toBe(1)
    expect(await db.workoutSets.count()).toBe(2)
    expect((await db.settings.get('app'))?.weightUnit).toBe('lb')
  })

  it('falls back to default settings when the backup has none', async () => {
    await seedWorkout()
    const backup = await exportBackup()
    const withoutSettings = { ...backup, data: { ...backup.data, settings: [] } }
    await importBackup(validateBackup(withoutSettings))
    expect(await db.settings.get('app')).toEqual(DEFAULT_SETTINGS)
  })

  it('removes data added after the backup was taken', async () => {
    await seedWorkout()
    const backup = validateBackup(JSON.parse(JSON.stringify(await exportBackup())))
    await db.exercises.add({
      id: 'extra',
      name: 'Extra',
      primaryMuscleGroup: 'Other',
      secondaryMuscleGroups: [],
      exerciseType: 'duration',
      defaultRestSeconds: 30,
      notes: '',
      createdAt: Date.now(),
      updatedAt: Date.now(),
      archived: false,
    })
    await importBackup(backup)
    expect(await db.exercises.count()).toBe(1)
  })
})
