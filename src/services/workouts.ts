import { db } from '@/db/database'
import { createId } from '@/lib/id'
import { roundWeightKg } from '@/lib/units'
import type {
  Exercise,
  RoutineExercise,
  WorkoutExercise,
  WorkoutSession,
  WorkoutSet,
} from '@/types'

export interface PreviousPerformance {
  sessionId: string
  sessionDate: number
  sets: WorkoutSet[]
}

function defaultTargets(exercise: Exercise | undefined): { reps: number | null; weight: number | null; duration: number | null }[] {
  if (!exercise) return [{ reps: null, weight: null, duration: null }]
  if (exercise.exerciseType === 'duration') {
    return [{ reps: null, weight: null, duration: 60 }]
  }
  return [{ reps: 8, weight: null, duration: null }]
}

export async function getActiveSession(): Promise<WorkoutSession | undefined> {
  return db.workoutSessions.where('status').equals('active').first()
}

export async function getLastPerformance(
  exerciseId: string,
): Promise<PreviousPerformance | null> {
  const workoutExercises = await db.workoutExercises
    .where('exerciseId')
    .equals(exerciseId)
    .toArray()
  if (workoutExercises.length === 0) return null

  const sessionIds = [...new Set(workoutExercises.map((exercise) => exercise.sessionId))]
  const sessions = await db.workoutSessions.where('id').anyOf(sessionIds).toArray()
  const completed = sessions
    .filter((session) => session.status === 'completed')
    .sort((a, b) => (b.finishedAt ?? b.startedAt) - (a.finishedAt ?? a.startedAt))
  const session = completed[0]
  if (!session) return null

  const candidates = workoutExercises.filter(
    (exercise) => exercise.sessionId === session.id && !exercise.skipped,
  )
  let bestSets: WorkoutSet[] = []
  for (const candidate of candidates) {
    const sets = await db.workoutSets
      .where('workoutExerciseId')
      .equals(candidate.id)
      .sortBy('setNumber')
    const completedSets = sets.filter((set) => set.completed)
    if (completedSets.length > bestSets.length) bestSets = completedSets
  }
  if (bestSets.length === 0) return null
  return { sessionId: session.id, sessionDate: session.startedAt, sets: bestSets }
}

export async function startWorkout(routineId: string): Promise<string> {
  const routine = await db.routines.get(routineId)
  if (!routine) throw new Error('Routine not found')
  const routineExercises = await db.routineExercises
    .where('routineId')
    .equals(routineId)
    .sortBy('position')
  if (routineExercises.length === 0) throw new Error('This routine has no exercises')

  const exercises = await db.exercises.bulkGet(
    routineExercises.map((exercise) => exercise.exerciseId),
  )

  const session: WorkoutSession = {
    id: createId(),
    routineId,
    routineName: routine.name,
    startedAt: Date.now(),
    finishedAt: null,
    durationSeconds: 0,
    status: 'active',
    notes: '',
  }

  const workoutExercises: WorkoutExercise[] = []
  const workoutSets: WorkoutSet[] = []

  for (let index = 0; index < routineExercises.length; index += 1) {
    const routineExercise = routineExercises[index] as RoutineExercise
    const exercise = exercises[index]
    if (!exercise) continue

    const workoutExercise: WorkoutExercise = {
      id: createId(),
      sessionId: session.id,
      exerciseId: exercise.id,
      exerciseName: exercise.name,
      muscleGroupSnapshot: exercise.primaryMuscleGroup,
      exerciseTypeSnapshot: exercise.exerciseType,
      position: workoutExercises.length,
      notes: routineExercise.notes || exercise.notes,
      restSeconds:
        routineExercise.restSeconds > 0
          ? routineExercise.restSeconds
          : exercise.defaultRestSeconds,
      skipped: false,
    }
    workoutExercises.push(workoutExercise)

    const previous = await getLastPerformance(exercise.id)
    const targets =
      routineExercise.setTargets.length > 0
        ? routineExercise.setTargets
        : defaultTargets(exercise)

    targets.forEach((target, setIndex) => {
      const previousSet = previous?.sets[setIndex]
      workoutSets.push({
        id: createId(),
        workoutExerciseId: workoutExercise.id,
        setNumber: setIndex + 1,
        targetWeight: target.weight,
        targetReps: target.reps,
        targetDuration: target.duration,
        actualWeight: previousSet?.actualWeight ?? target.weight,
        actualReps: previousSet?.actualReps ?? target.reps,
        actualDuration: previousSet?.actualDuration ?? target.duration,
        completed: false,
        completedAt: null,
      })
    })
  }

  await db.transaction(
    'rw',
    db.workoutSessions,
    db.workoutExercises,
    db.workoutSets,
    async () => {
      await db.workoutSessions.add(session)
      if (workoutExercises.length > 0) await db.workoutExercises.bulkAdd(workoutExercises)
      if (workoutSets.length > 0) await db.workoutSets.bulkAdd(workoutSets)
    },
  )
  return session.id
}

export async function setSetCompleted(setId: string, completed: boolean): Promise<void> {
  await db.workoutSets.update(setId, {
    completed,
    completedAt: completed ? Date.now() : null,
  })
}

export async function updateSetValues(
  setId: string,
  values: {
    actualWeight?: number | null
    actualReps?: number | null
    actualDuration?: number | null
  },
): Promise<void> {
  const patch: {
    actualWeight?: number | null
    actualReps?: number | null
    actualDuration?: number | null
  } = {}
  if (values.actualWeight !== undefined) {
    patch.actualWeight =
      values.actualWeight === null ? null : roundWeightKg(Math.max(0, values.actualWeight))
  }
  if (values.actualReps !== undefined) {
    patch.actualReps =
      values.actualReps === null ? null : Math.max(0, Math.round(values.actualReps))
  }
  if (values.actualDuration !== undefined) {
    patch.actualDuration =
      values.actualDuration === null ? null : Math.max(0, Math.round(values.actualDuration))
  }
  if (Object.keys(patch).length > 0) await db.workoutSets.update(setId, patch)
}

export async function addSet(workoutExerciseId: string): Promise<void> {
  const sets = await db.workoutSets
    .where('workoutExerciseId')
    .equals(workoutExerciseId)
    .sortBy('setNumber')
  const last = sets[sets.length - 1]
  await db.workoutSets.add({
    id: createId(),
    workoutExerciseId,
    setNumber: (last?.setNumber ?? 0) + 1,
    targetWeight: last?.targetWeight ?? null,
    targetReps: last?.targetReps ?? null,
    targetDuration: last?.targetDuration ?? null,
    actualWeight: last?.actualWeight ?? null,
    actualReps: last?.actualReps ?? null,
    actualDuration: last?.actualDuration ?? null,
    completed: false,
    completedAt: null,
  })
}

export async function removeLastSet(workoutExerciseId: string): Promise<void> {
  const sets = await db.workoutSets
    .where('workoutExerciseId')
    .equals(workoutExerciseId)
    .sortBy('setNumber')
  if (sets.length <= 1) return
  const last = sets[sets.length - 1]
  if (last) await db.workoutSets.delete(last.id)
}

export async function setExerciseSkipped(
  workoutExerciseId: string,
  skipped: boolean,
): Promise<void> {
  await db.workoutExercises.update(workoutExerciseId, { skipped })
}

export async function updateWorkoutExerciseNotes(
  workoutExerciseId: string,
  notes: string,
): Promise<void> {
  await db.workoutExercises.update(workoutExerciseId, { notes })
}

export async function addExerciseToWorkout(
  sessionId: string,
  exerciseId: string,
): Promise<void> {
  const [session, exercise] = await Promise.all([
    db.workoutSessions.get(sessionId),
    db.exercises.get(exerciseId),
  ])
  if (!session) throw new Error('Workout not found')
  if (!exercise) throw new Error('Exercise not found')

  const existing = await db.workoutExercises.where('sessionId').equals(sessionId).toArray()
  const position = existing.reduce((max, item) => Math.max(max, item.position), -1) + 1

  const workoutExercise: WorkoutExercise = {
    id: createId(),
    sessionId,
    exerciseId: exercise.id,
    exerciseName: exercise.name,
    muscleGroupSnapshot: exercise.primaryMuscleGroup,
    exerciseTypeSnapshot: exercise.exerciseType,
    position,
    notes: exercise.notes,
    restSeconds: exercise.defaultRestSeconds,
    skipped: false,
  }

  const previous = await getLastPerformance(exercise.id)
  const setCount = Math.min(Math.max(previous?.sets.length ?? 1, 1), 10)
  const sets: WorkoutSet[] = []
  for (let index = 0; index < setCount; index += 1) {
    const previousSet = previous?.sets[index]
    sets.push({
      id: createId(),
      workoutExerciseId: workoutExercise.id,
      setNumber: index + 1,
      targetWeight: null,
      targetReps: null,
      targetDuration: null,
      actualWeight: previousSet?.actualWeight ?? null,
      actualReps: previousSet?.actualReps ?? null,
      actualDuration: previousSet?.actualDuration ?? null,
      completed: false,
      completedAt: null,
    })
  }

  await db.transaction('rw', db.workoutExercises, db.workoutSets, async () => {
    await db.workoutExercises.add(workoutExercise)
    await db.workoutSets.bulkAdd(sets)
  })
}

export async function removeExerciseFromWorkout(workoutExerciseId: string): Promise<void> {
  await db.transaction('rw', db.workoutExercises, db.workoutSets, async () => {
    await db.workoutSets.where('workoutExerciseId').equals(workoutExerciseId).delete()
    await db.workoutExercises.delete(workoutExerciseId)
  })
}

export async function finishWorkout(sessionId: string, notes = ''): Promise<void> {
  const session = await db.workoutSessions.get(sessionId)
  if (!session) throw new Error('Workout not found')
  const finishedAt = Date.now()
  await db.workoutSessions.update(sessionId, {
    finishedAt,
    durationSeconds: Math.max(0, Math.round((finishedAt - session.startedAt) / 1000)),
    status: 'completed',
    notes: notes.trim(),
  })
}

export async function deleteSession(sessionId: string): Promise<void> {
  await db.transaction(
    'rw',
    db.workoutSessions,
    db.workoutExercises,
    db.workoutSets,
    async () => {
      const exercises = await db.workoutExercises
        .where('sessionId')
        .equals(sessionId)
        .toArray()
      const ids = exercises.map((exercise) => exercise.id)
      if (ids.length > 0) {
        await db.workoutSets.where('workoutExerciseId').anyOf(ids).delete()
      }
      await db.workoutExercises.where('sessionId').equals(sessionId).delete()
      await db.workoutSessions.delete(sessionId)
    },
  )
}

export async function updateSessionDetails(
  sessionId: string,
  values: { notes?: string; durationSeconds?: number },
): Promise<void> {
  const patch: Partial<WorkoutSession> = {}
  if (values.notes !== undefined) patch.notes = values.notes
  if (values.durationSeconds !== undefined) {
    patch.durationSeconds = Math.max(0, Math.round(values.durationSeconds))
  }
  if (Object.keys(patch).length > 0) {
    await db.workoutSessions.update(sessionId, patch)
  }
}
