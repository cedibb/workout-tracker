export const MUSCLE_GROUPS = [
  'Chest',
  'Back',
  'Shoulders',
  'Biceps',
  'Triceps',
  'Forearms',
  'Quadriceps',
  'Hamstrings',
  'Glutes',
  'Calves',
  'Abdominals',
  'Other',
] as const

export type MuscleGroup = (typeof MUSCLE_GROUPS)[number]

export const EXERCISE_TYPES = ['weight-reps', 'bodyweight-reps', 'duration'] as const

export type ExerciseType = (typeof EXERCISE_TYPES)[number]

export const EXERCISE_TYPE_LABELS: Record<ExerciseType, string> = {
  'weight-reps': 'Weight & reps',
  'bodyweight-reps': 'Bodyweight & reps',
  duration: 'Duration',
}

export type WeightUnit = 'kg' | 'lb'
export type ThemePreference = 'light' | 'dark' | 'system'
export type SessionStatus = 'active' | 'completed'

export interface Exercise {
  id: string
  name: string
  primaryMuscleGroup: MuscleGroup
  secondaryMuscleGroups: MuscleGroup[]
  exerciseType: ExerciseType
  defaultRestSeconds: number
  notes: string
  createdAt: number
  updatedAt: number
  archived: boolean
}

export interface Routine {
  id: string
  name: string
  description: string
  createdAt: number
  updatedAt: number
  archived: boolean
}

export interface SetTarget {
  reps: number | null
  /** Kilograms. */
  weight: number | null
  /** Seconds, duration exercises only. */
  duration: number | null
}

export interface RoutineExercise {
  id: string
  routineId: string
  exerciseId: string
  position: number
  restSeconds: number
  notes: string
  setTargets: SetTarget[]
}

export interface WorkoutSession {
  id: string
  routineId: string | null
  routineName: string
  startedAt: number
  finishedAt: number | null
  durationSeconds: number
  status: SessionStatus
  notes: string
}

export interface WorkoutExercise {
  id: string
  sessionId: string
  exerciseId: string
  exerciseName: string
  muscleGroupSnapshot: MuscleGroup
  exerciseTypeSnapshot: ExerciseType
  position: number
  notes: string
  restSeconds: number
  skipped: boolean
}

export interface WorkoutSet {
  id: string
  workoutExerciseId: string
  setNumber: number
  /** Kilograms. */
  targetWeight: number | null
  targetReps: number | null
  targetDuration: number | null
  /** Kilograms. */
  actualWeight: number | null
  actualReps: number | null
  actualDuration: number | null
  completed: boolean
  completedAt: number | null
}

export interface AppSettings {
  id: 'app'
  theme: ThemePreference
  weightUnit: WeightUnit
  defaultRestSeconds: number
  timerSoundEnabled: boolean
  vibrationEnabled: boolean
  screenWakeLockEnabled: boolean
}

export const DEFAULT_SETTINGS: AppSettings = {
  id: 'app',
  theme: 'dark',
  weightUnit: 'kg',
  defaultRestSeconds: 90,
  timerSoundEnabled: true,
  vibrationEnabled: true,
  screenWakeLockEnabled: true,
}
