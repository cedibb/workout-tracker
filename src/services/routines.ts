import { db } from '@/db/database'
import { createId } from '@/lib/id'
import { roundWeightKg } from '@/lib/units'
import type { Routine, RoutineExercise, SetTarget } from '@/types'

export interface RoutineExerciseInput {
  exerciseId: string
  restSeconds: number
  notes: string
  setTargets: SetTarget[]
}

export interface RoutineInput {
  name: string
  description: string
  exercises: RoutineExerciseInput[]
}

function sanitizeTarget(target: SetTarget): SetTarget {
  const cleanCount = (value: number | null): number | null =>
    value === null || !Number.isFinite(value) ? null : Math.max(0, Math.round(value))
  const cleanWeight = (value: number | null): number | null =>
    value === null || !Number.isFinite(value) ? null : roundWeightKg(Math.max(0, value))
  return {
    reps: cleanCount(target.reps),
    weight: cleanWeight(target.weight),
    duration: cleanCount(target.duration),
  }
}

function normalizeInput(input: RoutineInput): RoutineInput {
  const name = input.name.trim()
  if (!name) throw new Error('Routine name is required')
  if (input.exercises.length === 0) throw new Error('Add at least one exercise')
  return {
    name,
    description: input.description.trim(),
    exercises: input.exercises.map((exercise) => ({
      exerciseId: exercise.exerciseId,
      restSeconds: Math.max(0, Math.round(exercise.restSeconds)),
      notes: exercise.notes.trim(),
      setTargets:
        exercise.setTargets.length > 0
          ? exercise.setTargets.map(sanitizeTarget)
          : [{ reps: null, weight: null, duration: null }],
    })),
  }
}

function toRoutineExercises(
  routineId: string,
  exercises: RoutineExerciseInput[],
): RoutineExercise[] {
  return exercises.map((exercise, index) => ({
    id: createId(),
    routineId,
    exerciseId: exercise.exerciseId,
    position: index,
    restSeconds: exercise.restSeconds,
    notes: exercise.notes,
    setTargets: exercise.setTargets,
  }))
}

export async function createRoutine(input: RoutineInput): Promise<string> {
  const normalized = normalizeInput(input)
  const timestamp = Date.now()
  const routine: Routine = {
    id: createId(),
    name: normalized.name,
    description: normalized.description,
    createdAt: timestamp,
    updatedAt: timestamp,
    archived: false,
  }
  const routineExercises = toRoutineExercises(routine.id, normalized.exercises)

  await db.transaction('rw', db.routines, db.routineExercises, async () => {
    await db.routines.add(routine)
    await db.routineExercises.bulkAdd(routineExercises)
  })
  return routine.id
}

export async function updateRoutine(id: string, input: RoutineInput): Promise<void> {
  const normalized = normalizeInput(input)
  const existing = await db.routines.get(id)
  if (!existing) throw new Error('Routine not found')
  const routineExercises = toRoutineExercises(id, normalized.exercises)

  await db.transaction('rw', db.routines, db.routineExercises, async () => {
    await db.routines.update(id, {
      name: normalized.name,
      description: normalized.description,
      updatedAt: Date.now(),
    })
    await db.routineExercises.where('routineId').equals(id).delete()
    await db.routineExercises.bulkAdd(routineExercises)
  })
}

export async function duplicateRoutine(id: string): Promise<string> {
  const routine = await db.routines.get(id)
  if (!routine) throw new Error('Routine not found')
  const routineExercises = await db.routineExercises
    .where('routineId')
    .equals(id)
    .sortBy('position')

  const timestamp = Date.now()
  const copy: Routine = {
    ...routine,
    id: createId(),
    name: `${routine.name} (copy)`,
    createdAt: timestamp,
    updatedAt: timestamp,
    archived: false,
  }
  const copiedExercises: RoutineExercise[] = routineExercises.map((exercise) => ({
    ...exercise,
    id: createId(),
    routineId: copy.id,
    setTargets: exercise.setTargets.map((target) => ({ ...target })),
  }))

  await db.transaction('rw', db.routines, db.routineExercises, async () => {
    await db.routines.add(copy)
    if (copiedExercises.length > 0) await db.routineExercises.bulkAdd(copiedExercises)
  })
  return copy.id
}

export async function setRoutineArchived(id: string, archived: boolean): Promise<void> {
  await db.routines.update(id, { archived, updatedAt: Date.now() })
}

/** Removes the routine only; completed workout history keeps its snapshots. */
export async function deleteRoutine(id: string): Promise<void> {
  await db.transaction('rw', db.routines, db.routineExercises, async () => {
    await db.routineExercises.where('routineId').equals(id).delete()
    await db.routines.delete(id)
  })
}

export async function getRoutineExercises(routineId: string): Promise<RoutineExercise[]> {
  return db.routineExercises.where('routineId').equals(routineId).sortBy('position')
}
