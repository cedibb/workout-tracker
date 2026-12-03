import { db } from '@/db/database'
import { createId } from '@/lib/id'
import type { Exercise, ExerciseType, MuscleGroup } from '@/types'

export interface ExerciseInput {
  name: string
  primaryMuscleGroup: MuscleGroup
  secondaryMuscleGroups: MuscleGroup[]
  exerciseType: ExerciseType
  defaultRestSeconds: number
  notes: string
}

function normalize(input: ExerciseInput): ExerciseInput {
  const name = input.name.trim()
  if (!name) throw new Error('Exercise name is required')
  if (!Number.isFinite(input.defaultRestSeconds) || input.defaultRestSeconds < 0) {
    throw new Error('Rest time must be a positive number of seconds')
  }
  return {
    name,
    primaryMuscleGroup: input.primaryMuscleGroup,
    secondaryMuscleGroups: input.secondaryMuscleGroups.filter(
      (group) => group !== input.primaryMuscleGroup,
    ),
    exerciseType: input.exerciseType,
    defaultRestSeconds: Math.round(input.defaultRestSeconds),
    notes: input.notes.trim(),
  }
}

export async function createExercise(input: ExerciseInput): Promise<Exercise> {
  const normalized = normalize(input)
  const timestamp = Date.now()
  const exercise: Exercise = {
    id: createId(),
    ...normalized,
    createdAt: timestamp,
    updatedAt: timestamp,
    archived: false,
  }
  await db.exercises.add(exercise)
  return exercise
}

export async function updateExercise(id: string, input: ExerciseInput): Promise<void> {
  const normalized = normalize(input)
  const existing = await db.exercises.get(id)
  if (!existing) throw new Error('Exercise not found')
  await db.exercises.update(id, { ...normalized, updatedAt: Date.now() })
}

export async function setExerciseArchived(id: string, archived: boolean): Promise<void> {
  await db.exercises.update(id, { archived, updatedAt: Date.now() })
}

export async function getExercise(id: string): Promise<Exercise | undefined> {
  return db.exercises.get(id)
}
