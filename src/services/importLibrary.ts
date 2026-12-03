import { db } from '@/db/database'
import { createId } from '@/lib/id'
import type { BackupFile } from './backup'

export interface ImportPreview {
  file: BackupFile
  exercisesToAdd: string[]
  exercisesSkipped: string[]
  routinesToAdd: string[]
  routinesSkipped: string[]
  /** Sessions in the file are never imported; surfaced so the UI can say so. */
  ignoredSessions: number
}

export interface ImportResult {
  addedExercises: number
  skippedExercises: number
  addedRoutines: number
  skippedRoutines: number
}

function nameKey(name: string): string {
  return name.trim().toLowerCase()
}

/**
 * Reads the file against local data without writing anything, so the user can
 * confirm what will be added and what is already present.
 */
export async function buildImportPreview(file: BackupFile): Promise<ImportPreview> {
  const [localExercises, localRoutines] = await Promise.all([
    db.exercises.toArray(),
    db.routines.toArray(),
  ])

  const existingExercises = new Set(localExercises.map((exercise) => nameKey(exercise.name)))
  const existingRoutines = new Set(localRoutines.map((routine) => nameKey(routine.name)))

  const exercisesToAdd: string[] = []
  const exercisesSkipped: string[] = []
  for (const exercise of file.data.exercises) {
    const key = nameKey(exercise.name)
    if (existingExercises.has(key)) {
      exercisesSkipped.push(exercise.name)
    } else {
      existingExercises.add(key)
      exercisesToAdd.push(exercise.name)
    }
  }

  const routinesToAdd: string[] = []
  const routinesSkipped: string[] = []
  for (const routine of file.data.routines) {
    const key = nameKey(routine.name)
    if (existingRoutines.has(key)) {
      routinesSkipped.push(routine.name)
    } else {
      existingRoutines.add(key)
      routinesToAdd.push(routine.name)
    }
  }

  return {
    file,
    exercisesToAdd,
    exercisesSkipped,
    routinesToAdd,
    routinesSkipped,
    ignoredSessions: file.data.workoutSessions.length,
  }
}

/**
 * Adds the imported library on top of existing data. Nothing is deleted: items
 * whose name already exists are skipped, everything else is inserted with new
 * identifiers so it can never collide with local records. Workout history from
 * the file is ignored.
 */
export async function importLibrary(preview: ImportPreview): Promise<ImportResult> {
  const { file } = preview

  return db.transaction('rw', db.exercises, db.routines, db.routineExercises, async () => {
    const localExercises = await db.exercises.toArray()
    const localRoutines = await db.routines.toArray()

    const exerciseIdByName = new Map(
      localExercises.map((exercise) => [nameKey(exercise.name), exercise.id]),
    )
    const routineNames = new Set(localRoutines.map((routine) => nameKey(routine.name)))

    const timestamp = Date.now()
    const importedExerciseIdMap = new Map<string, string>()
    let addedExercises = 0
    let skippedExercises = 0

    for (const exercise of file.data.exercises) {
      const key = nameKey(exercise.name)
      const existingId = exerciseIdByName.get(key)
      if (existingId) {
        importedExerciseIdMap.set(exercise.id, existingId)
        skippedExercises += 1
        continue
      }

      const id = createId()
      await db.exercises.add({
        ...exercise,
        id,
        createdAt: timestamp,
        updatedAt: timestamp,
      })
      importedExerciseIdMap.set(exercise.id, id)
      exerciseIdByName.set(key, id)
      addedExercises += 1
    }

    const exercisesByRoutineId = new Map<string, typeof file.data.routineExercises>()
    for (const item of file.data.routineExercises) {
      const list = exercisesByRoutineId.get(item.routineId) ?? []
      list.push(item)
      exercisesByRoutineId.set(item.routineId, list)
    }

    let addedRoutines = 0
    let skippedRoutines = 0

    for (const routine of file.data.routines) {
      const key = nameKey(routine.name)
      if (routineNames.has(key)) {
        skippedRoutines += 1
        continue
      }

      const routineId = createId()
      await db.routines.add({
        ...routine,
        id: routineId,
        createdAt: timestamp,
        updatedAt: timestamp,
      })

      const items = (exercisesByRoutineId.get(routine.id) ?? []).sort(
        (a, b) => a.position - b.position,
      )
      const rows = items.map((item, index) => {
        const exerciseId = importedExerciseIdMap.get(item.exerciseId)
        if (!exerciseId) {
          throw new Error(`Routine "${routine.name}" references an exercise missing from the file`)
        }
        return {
          id: createId(),
          routineId,
          exerciseId,
          position: index,
          restSeconds: item.restSeconds,
          notes: item.notes,
          setTargets: item.setTargets.map((target) => ({ ...target })),
        }
      })
      if (rows.length > 0) await db.routineExercises.bulkAdd(rows)

      routineNames.add(key)
      addedRoutines += 1
    }

    return { addedExercises, skippedExercises, addedRoutines, skippedRoutines }
  })
}
