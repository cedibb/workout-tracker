import { DB_VERSION, db } from '@/db/database'
import { APP_ID } from '@/lib/performance'
import {
  DEFAULT_SETTINGS,
  EXERCISE_TYPES,
  MUSCLE_GROUPS,
  type AppSettings,
  type Exercise,
  type ExerciseType,
  type MuscleGroup,
  type Routine,
  type RoutineExercise,
  type SetTarget,
  type WorkoutExercise,
  type WorkoutSession,
  type WorkoutSet,
} from '@/types'

export interface BackupPayload {
  exercises: Exercise[]
  routines: Routine[]
  routineExercises: RoutineExercise[]
  workoutSessions: WorkoutSession[]
  workoutExercises: WorkoutExercise[]
  workoutSets: WorkoutSet[]
  settings: AppSettings[]
}

export interface BackupFile {
  app: typeof APP_ID
  schemaVersion: number
  exportedAt: string
  data: BackupPayload
}

export class BackupValidationError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'BackupValidationError'
  }
}

/** Reads and validates a user-selected file, with messages safe to show in the UI. */
export async function readBackupFile(file: File): Promise<BackupFile> {
  const text = await file.text()
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    throw new BackupValidationError(
      'This file is not valid JSON. Choose a backup exported by Workout Tracker.',
    )
  }
  return validateBackup(parsed)
}

export async function exportBackup(): Promise<BackupFile> {
  const [exercises, routines, routineExercises, workoutSessions, workoutExercises, workoutSets, settings] =
    await Promise.all([
      db.exercises.toArray(),
      db.routines.toArray(),
      db.routineExercises.toArray(),
      db.workoutSessions.toArray(),
      db.workoutExercises.toArray(),
      db.workoutSets.toArray(),
      db.settings.toArray(),
    ])

  return {
    app: APP_ID,
    schemaVersion: DB_VERSION,
    exportedAt: new Date().toISOString(),
    data: {
      exercises,
      routines,
      routineExercises,
      workoutSessions,
      workoutExercises,
      workoutSets,
      settings,
    },
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function fail(message: string): never {
  throw new BackupValidationError(message)
}

function readObject(value: unknown, label: string): Record<string, unknown> {
  if (!isRecord(value)) fail(`${label} must be an object`)
  return value
}

function readArray(root: Record<string, unknown>, key: string, label: string): unknown[] {
  const value = root[key]
  if (!Array.isArray(value)) fail(`${label} must be an array`)
  return value
}

function readString(source: Record<string, unknown>, key: string, label: string): string {
  const value = source[key]
  if (typeof value !== 'string') fail(`${label} must be a string`)
  return value
}

function readNumber(source: Record<string, unknown>, key: string, label: string): number {
  const value = source[key]
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    fail(`${label} must be a finite number`)
  }
  return value
}

function readNullableNumber(
  source: Record<string, unknown>,
  key: string,
  label: string,
): number | null {
  const value = source[key]
  if (value === null) return null
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    fail(`${label} must be a number or null`)
  }
  return value
}

function readBoolean(source: Record<string, unknown>, key: string, label: string): boolean {
  const value = source[key]
  if (typeof value !== 'boolean') fail(`${label} must be a boolean`)
  return value
}

function readMuscleGroup(source: Record<string, unknown>, key: string, label: string): MuscleGroup {
  const value = readString(source, key, label)
  if (!MUSCLE_GROUPS.includes(value as MuscleGroup)) fail(`${label} is not a valid muscle group`)
  return value as MuscleGroup
}

function readExerciseType(
  source: Record<string, unknown>,
  key: string,
  label: string,
): ExerciseType {
  const value = readString(source, key, label)
  if (!EXERCISE_TYPES.includes(value as ExerciseType)) fail(`${label} is not a valid exercise type`)
  return value as ExerciseType
}

function parseExercise(value: unknown, index: number): Exercise {
  const source = readObject(value, `exercises[${index}]`)
  const secondary = source.secondaryMuscleGroups
  if (!Array.isArray(secondary)) fail(`exercises[${index}].secondaryMuscleGroups must be an array`)
  return {
    id: readString(source, 'id', `exercises[${index}].id`),
    name: readString(source, 'name', `exercises[${index}].name`),
    primaryMuscleGroup: readMuscleGroup(
      source,
      'primaryMuscleGroup',
      `exercises[${index}].primaryMuscleGroup`,
    ),
    secondaryMuscleGroups: secondary.map((group, groupIndex) => {
      if (typeof group !== 'string' || !MUSCLE_GROUPS.includes(group as MuscleGroup)) {
        fail(`exercises[${index}].secondaryMuscleGroups[${groupIndex}] is invalid`)
      }
      return group as MuscleGroup
    }),
    exerciseType: readExerciseType(source, 'exerciseType', `exercises[${index}].exerciseType`),
    defaultRestSeconds: readNumber(
      source,
      'defaultRestSeconds',
      `exercises[${index}].defaultRestSeconds`,
    ),
    notes: readString(source, 'notes', `exercises[${index}].notes`),
    createdAt: readNumber(source, 'createdAt', `exercises[${index}].createdAt`),
    updatedAt: readNumber(source, 'updatedAt', `exercises[${index}].updatedAt`),
    archived: readBoolean(source, 'archived', `exercises[${index}].archived`),
  }
}

function parseRoutine(value: unknown, index: number): Routine {
  const source = readObject(value, `routines[${index}]`)
  return {
    id: readString(source, 'id', `routines[${index}].id`),
    name: readString(source, 'name', `routines[${index}].name`),
    description: readString(source, 'description', `routines[${index}].description`),
    createdAt: readNumber(source, 'createdAt', `routines[${index}].createdAt`),
    updatedAt: readNumber(source, 'updatedAt', `routines[${index}].updatedAt`),
    archived: readBoolean(source, 'archived', `routines[${index}].archived`),
  }
}

function parseSetTarget(value: unknown, label: string): SetTarget {
  const source = readObject(value, label)
  return {
    reps: readNullableNumber(source, 'reps', `${label}.reps`),
    weight: readNullableNumber(source, 'weight', `${label}.weight`),
    duration: readNullableNumber(source, 'duration', `${label}.duration`),
  }
}

function parseRoutineExercise(value: unknown, index: number): RoutineExercise {
  const source = readObject(value, `routineExercises[${index}]`)
  const targets = readArray(source, 'setTargets', `routineExercises[${index}].setTargets`)
  return {
    id: readString(source, 'id', `routineExercises[${index}].id`),
    routineId: readString(source, 'routineId', `routineExercises[${index}].routineId`),
    exerciseId: readString(source, 'exerciseId', `routineExercises[${index}].exerciseId`),
    position: readNumber(source, 'position', `routineExercises[${index}].position`),
    restSeconds: readNumber(source, 'restSeconds', `routineExercises[${index}].restSeconds`),
    notes: readString(source, 'notes', `routineExercises[${index}].notes`),
    setTargets: targets.map((target, targetIndex) =>
      parseSetTarget(target, `routineExercises[${index}].setTargets[${targetIndex}]`),
    ),
  }
}

function parseSession(value: unknown, index: number): WorkoutSession {
  const source = readObject(value, `workoutSessions[${index}]`)
  const status = readString(source, 'status', `workoutSessions[${index}].status`)
  if (status !== 'active' && status !== 'completed') {
    fail(`workoutSessions[${index}].status must be "active" or "completed"`)
  }
  const routineId = source.routineId
  if (routineId !== null && typeof routineId !== 'string') {
    fail(`workoutSessions[${index}].routineId must be a string or null`)
  }
  return {
    id: readString(source, 'id', `workoutSessions[${index}].id`),
    routineId,
    routineName: readString(source, 'routineName', `workoutSessions[${index}].routineName`),
    startedAt: readNumber(source, 'startedAt', `workoutSessions[${index}].startedAt`),
    finishedAt: readNullableNumber(source, 'finishedAt', `workoutSessions[${index}].finishedAt`),
    durationSeconds: readNumber(
      source,
      'durationSeconds',
      `workoutSessions[${index}].durationSeconds`,
    ),
    status,
    notes: readString(source, 'notes', `workoutSessions[${index}].notes`),
  }
}

function parseWorkoutExercise(value: unknown, index: number): WorkoutExercise {
  const source = readObject(value, `workoutExercises[${index}]`)
  return {
    id: readString(source, 'id', `workoutExercises[${index}].id`),
    sessionId: readString(source, 'sessionId', `workoutExercises[${index}].sessionId`),
    exerciseId: readString(source, 'exerciseId', `workoutExercises[${index}].exerciseId`),
    exerciseName: readString(source, 'exerciseName', `workoutExercises[${index}].exerciseName`),
    muscleGroupSnapshot: readMuscleGroup(
      source,
      'muscleGroupSnapshot',
      `workoutExercises[${index}].muscleGroupSnapshot`,
    ),
    exerciseTypeSnapshot: readExerciseType(
      source,
      'exerciseTypeSnapshot',
      `workoutExercises[${index}].exerciseTypeSnapshot`,
    ),
    position: readNumber(source, 'position', `workoutExercises[${index}].position`),
    notes: readString(source, 'notes', `workoutExercises[${index}].notes`),
    restSeconds: readNumber(source, 'restSeconds', `workoutExercises[${index}].restSeconds`),
    skipped: readBoolean(source, 'skipped', `workoutExercises[${index}].skipped`),
  }
}

function parseWorkoutSet(value: unknown, index: number): WorkoutSet {
  const source = readObject(value, `workoutSets[${index}]`)
  return {
    id: readString(source, 'id', `workoutSets[${index}].id`),
    workoutExerciseId: readString(
      source,
      'workoutExerciseId',
      `workoutSets[${index}].workoutExerciseId`,
    ),
    setNumber: readNumber(source, 'setNumber', `workoutSets[${index}].setNumber`),
    targetWeight: readNullableNumber(
      source,
      'targetWeight',
      `workoutSets[${index}].targetWeight`,
    ),
    targetReps: readNullableNumber(source, 'targetReps', `workoutSets[${index}].targetReps`),
    targetDuration: readNullableNumber(
      source,
      'targetDuration',
      `workoutSets[${index}].targetDuration`,
    ),
    actualWeight: readNullableNumber(
      source,
      'actualWeight',
      `workoutSets[${index}].actualWeight`,
    ),
    actualReps: readNullableNumber(source, 'actualReps', `workoutSets[${index}].actualReps`),
    actualDuration: readNullableNumber(
      source,
      'actualDuration',
      `workoutSets[${index}].actualDuration`,
    ),
    completed: readBoolean(source, 'completed', `workoutSets[${index}].completed`),
    completedAt: readNullableNumber(
      source,
      'completedAt',
      `workoutSets[${index}].completedAt`,
    ),
  }
}

function parseSettings(value: unknown, index: number): AppSettings {
  const source = readObject(value, `settings[${index}]`)
  const theme = readString(source, 'theme', `settings[${index}].theme`)
  if (theme !== 'light' && theme !== 'dark' && theme !== 'system') {
    fail(`settings[${index}].theme is invalid`)
  }
  const weightUnit = readString(source, 'weightUnit', `settings[${index}].weightUnit`)
  if (weightUnit !== 'kg' && weightUnit !== 'lb') {
    fail(`settings[${index}].weightUnit is invalid`)
  }
  return {
    id: 'app',
    theme,
    weightUnit,
    defaultRestSeconds: readNumber(
      source,
      'defaultRestSeconds',
      `settings[${index}].defaultRestSeconds`,
    ),
    timerSoundEnabled: readBoolean(
      source,
      'timerSoundEnabled',
      `settings[${index}].timerSoundEnabled`,
    ),
    vibrationEnabled: readBoolean(
      source,
      'vibrationEnabled',
      `settings[${index}].vibrationEnabled`,
    ),
    screenWakeLockEnabled: readBoolean(
      source,
      'screenWakeLockEnabled',
      `settings[${index}].screenWakeLockEnabled`,
    ),
  }
}

function assertUniqueIds(records: { id: string }[], label: string): Set<string> {
  const ids = new Set<string>()
  for (const record of records) {
    if (ids.has(record.id)) fail(`${label} contains duplicate id "${record.id}"`)
    ids.add(record.id)
  }
  return ids
}

function assertReferences<T extends { id: string }>(
  records: T[],
  key: keyof T & string,
  validIds: Set<string>,
  label: string,
): void {
  for (const record of records) {
    const reference: unknown = record[key]
    if (typeof reference !== 'string' || !validIds.has(reference)) {
      fail(`${label} references missing ${key} "${String(reference)}"`)
    }
  }
}

export function validateBackup(input: unknown): BackupFile {
  const root = readObject(input, 'Backup file')
  if (root.app !== APP_ID) fail('This file was not exported by Workout Tracker')
  const schemaVersion = readNumber(root, 'schemaVersion', 'schemaVersion')
  if (schemaVersion !== DB_VERSION) {
    fail(
      `Unsupported backup schema version ${schemaVersion}. This app supports version ${DB_VERSION}.`,
    )
  }
  const exportedAt = readString(root, 'exportedAt', 'exportedAt')
  if (Number.isNaN(Date.parse(exportedAt))) fail('exportedAt must be an ISO date string')

  const data = readObject(root.data, 'data')
  const exercises = readArray(data, 'exercises', 'data.exercises').map(parseExercise)
  const routines = readArray(data, 'routines', 'data.routines').map(parseRoutine)
  const routineExercises = readArray(data, 'routineExercises', 'data.routineExercises').map(
    parseRoutineExercise,
  )
  const workoutSessions = readArray(data, 'workoutSessions', 'data.workoutSessions').map(
    parseSession,
  )
  const workoutExercises = readArray(data, 'workoutExercises', 'data.workoutExercises').map(
    parseWorkoutExercise,
  )
  const workoutSets = readArray(data, 'workoutSets', 'data.workoutSets').map(parseWorkoutSet)

  const rawSettings = data.settings
  const settings: AppSettings[] = Array.isArray(rawSettings)
    ? rawSettings.map(parseSettings)
    : []

  if (settings.length > 1) fail('data.settings must contain at most one record')

  const exerciseIds = assertUniqueIds(exercises, 'exercises')
  const routineIds = assertUniqueIds(routines, 'routines')
  assertUniqueIds(routineExercises, 'routineExercises')
  const sessionIds = assertUniqueIds(workoutSessions, 'workoutSessions')
  const workoutExerciseIds = assertUniqueIds(workoutExercises, 'workoutExercises')
  assertUniqueIds(workoutSets, 'workoutSets')

  assertReferences(routineExercises, 'routineId', routineIds, 'routineExercises')
  assertReferences(routineExercises, 'exerciseId', exerciseIds, 'routineExercises')
  assertReferences(workoutExercises, 'sessionId', sessionIds, 'workoutExercises')
  assertReferences(workoutSets, 'workoutExerciseId', workoutExerciseIds, 'workoutSets')

  return {
    app: APP_ID,
    schemaVersion,
    exportedAt,
    data: {
      exercises,
      routines,
      routineExercises,
      workoutSessions,
      workoutExercises,
      workoutSets,
      settings,
    },
  }
}

export async function importBackup(file: BackupFile): Promise<void> {
  const payload = file.data
  await db.transaction(
    'rw',
    [
      db.exercises,
      db.routines,
      db.routineExercises,
      db.workoutSessions,
      db.workoutExercises,
      db.workoutSets,
      db.settings,
    ],
    async () => {
      await Promise.all([
        db.exercises.clear(),
        db.routines.clear(),
        db.routineExercises.clear(),
        db.workoutSessions.clear(),
        db.workoutExercises.clear(),
        db.workoutSets.clear(),
        db.settings.clear(),
      ])

      if (payload.exercises.length > 0) await db.exercises.bulkAdd(payload.exercises)
      if (payload.routines.length > 0) await db.routines.bulkAdd(payload.routines)
      if (payload.routineExercises.length > 0) {
        await db.routineExercises.bulkAdd(payload.routineExercises)
      }
      if (payload.workoutSessions.length > 0) {
        await db.workoutSessions.bulkAdd(payload.workoutSessions)
      }
      if (payload.workoutExercises.length > 0) {
        await db.workoutExercises.bulkAdd(payload.workoutExercises)
      }
      if (payload.workoutSets.length > 0) await db.workoutSets.bulkAdd(payload.workoutSets)

      const settings = payload.settings[0]
      await db.settings.put(settings ? { ...settings, id: 'app' } : DEFAULT_SETTINGS)
    },
  )
}

export async function clearAllData(): Promise<void> {
  await db.transaction(
    'rw',
    [
      db.exercises,
      db.routines,
      db.routineExercises,
      db.workoutSessions,
      db.workoutExercises,
      db.workoutSets,
      db.settings,
    ],
    async () => {
      await Promise.all([
        db.exercises.clear(),
        db.routines.clear(),
        db.routineExercises.clear(),
        db.workoutSessions.clear(),
        db.workoutExercises.clear(),
        db.workoutSets.clear(),
        db.settings.clear(),
      ])
      await db.settings.put(DEFAULT_SETTINGS)
    },
  )
}
