import type {
  MuscleGroup,
  WorkoutExercise,
  WorkoutSession,
  WorkoutSet,
} from '@/types'
import {
  DAY_MS,
  addDays,
  addMonths,
  addYears,
  startOfDay,
  startOfMonth,
  startOfWeek,
  toDayKey,
  toMonthKey,
} from './date'

export interface AnalyticsData {
  sessions: WorkoutSession[]
  exercises: WorkoutExercise[]
  sets: WorkoutSet[]
}

export interface DateRange {
  from: number
  to: number
}

export type RangePreset = '7d' | '30d' | '90d' | '6m' | '1y' | 'all' | 'custom'

export const RANGE_PRESETS: { value: RangePreset; label: string }[] = [
  { value: '7d', label: 'Last 7 days' },
  { value: '30d', label: 'Last 30 days' },
  { value: '90d', label: 'Last 90 days' },
  { value: '6m', label: 'Last 6 months' },
  { value: '1y', label: 'Last year' },
  { value: 'all', label: 'All time' },
  { value: 'custom', label: 'Custom range' },
]

export function rangeFromPreset(
  preset: RangePreset,
  now = Date.now(),
  custom?: { from: number; to: number },
): DateRange {
  switch (preset) {
    case '7d':
      return { from: startOfDay(addDays(now, -6)), to: now }
    case '30d':
      return { from: startOfDay(addDays(now, -29)), to: now }
    case '90d':
      return { from: startOfDay(addDays(now, -89)), to: now }
    case '6m':
      return { from: startOfDay(addMonths(now, -6)), to: now }
    case '1y':
      return { from: startOfDay(addYears(now, -1)), to: now }
    case 'all':
      return { from: 0, to: Number.MAX_SAFE_INTEGER }
    case 'custom':
      return custom ?? { from: 0, to: Number.MAX_SAFE_INTEGER }
  }
}

export function inRange(timestamp: number, range: DateRange): boolean {
  return timestamp >= range.from && timestamp <= range.to
}

export function completedSessions(data: AnalyticsData): WorkoutSession[] {
  return data.sessions.filter((session) => session.status === 'completed')
}

export function filterDataByRange(data: AnalyticsData, range: DateRange): AnalyticsData {
  const sessions = completedSessions(data).filter((session) =>
    inRange(session.startedAt, range),
  )
  const sessionIds = new Set(sessions.map((session) => session.id))
  const exercises = data.exercises.filter(
    (exercise) => sessionIds.has(exercise.sessionId) && !exercise.skipped,
  )
  const exerciseIds = new Set(exercises.map((exercise) => exercise.id))
  const sets = data.sets.filter((set) => exerciseIds.has(set.workoutExerciseId))
  return { sessions, exercises, sets }
}

export function isWeighted(exercise: WorkoutExercise): boolean {
  return exercise.exerciseTypeSnapshot === 'weight-reps'
}

export function setVolume(exercise: WorkoutExercise, set: WorkoutSet): number {
  if (!set.completed || !isWeighted(exercise)) return 0
  if (set.actualWeight === null || set.actualReps === null) return 0
  return set.actualWeight * set.actualReps
}

/**
 * Epley formula. Returns null for non-weight exercises, uncompleted sets and
 * repetition counts outside the 1–10 range the plan considers meaningful.
 * A single repetition is treated as the actual lifted weight.
 */
export function estimateOneRepMax(set: WorkoutSet): number | null {
  if (!set.completed || set.actualWeight === null || set.actualReps === null) return null
  if (set.actualWeight <= 0 || set.actualReps < 1 || set.actualReps > 10) return null
  if (set.actualReps === 1) return set.actualWeight
  return set.actualWeight * (1 + set.actualReps / 30)
}

export function setReps(set: WorkoutSet): number {
  return set.actualReps ?? 0
}

export interface SessionTotals {
  completedSets: number
  totalSets: number
  completedExercises: number
  totalExercises: number
  volume: number
}

export function sessionTotals(data: AnalyticsData, sessionId: string): SessionTotals {
  const exercises = data.exercises.filter(
    (exercise) => exercise.sessionId === sessionId && !exercise.skipped,
  )
  const exercisesById = new Map(exercises.map((exercise) => [exercise.id, exercise]))
  const sets = data.sets.filter((set) => exercisesById.has(set.workoutExerciseId))
  let completedSets = 0
  let volume = 0
  for (const set of sets) {
    if (!set.completed) continue
    completedSets += 1
    const exercise = exercisesById.get(set.workoutExerciseId)
    if (exercise) volume += setVolume(exercise, set)
  }
  const completedExercises = exercises.filter(
    (exercise) =>
      !exercise.skipped &&
      sets.some((set) => set.workoutExerciseId === exercise.id && set.completed),
  ).length
  return {
    completedSets,
    totalSets: sets.length,
    completedExercises,
    totalExercises: exercises.filter((exercise) => !exercise.skipped).length,
    volume,
  }
}

export interface OverviewStats {
  totalWorkouts: number
  totalSets: number
  totalVolume: number
  trainingDays: number
  totalDurationSeconds: number
  averageDurationSeconds: number
  workoutsPerWeek: number
  workoutsThisWeek: number
  workoutsThisMonth: number
}

export function computeOverview(
  data: AnalyticsData,
  range: DateRange,
  now = Date.now(),
): OverviewStats {
  const scoped = filterDataByRange(data, range)
  const allSessions = completedSessions(data)

  let totalSets = 0
  let totalVolume = 0
  const exerciseById = new Map(scoped.exercises.map((exercise) => [exercise.id, exercise]))
  for (const set of scoped.sets) {
    if (!set.completed) continue
    totalSets += 1
    const exercise = exerciseById.get(set.workoutExerciseId)
    if (exercise) totalVolume += setVolume(exercise, set)
  }

  const trainingDays = new Set(scoped.sessions.map((session) => toDayKey(session.startedAt))).size
  const totalDurationSeconds = scoped.sessions.reduce(
    (total, session) => total + (session.durationSeconds || 0),
    0,
  )
  const weekStart = startOfWeek(now)
  const monthStart = startOfMonth(now)

  const allTimeFrom =
    allSessions.length > 0
      ? startOfDay(Math.min(...allSessions.map((session) => session.startedAt)))
      : now
  const spanStart = range.from > 0 ? range.from : allTimeFrom
  const spanWeeks = Math.max(1, (Math.min(range.to, now) - spanStart) / (7 * DAY_MS))

  return {
    totalWorkouts: scoped.sessions.length,
    totalSets,
    totalVolume,
    trainingDays,
    totalDurationSeconds,
    averageDurationSeconds:
      scoped.sessions.length > 0 ? totalDurationSeconds / scoped.sessions.length : 0,
    workoutsPerWeek: scoped.sessions.length / spanWeeks,
    workoutsThisWeek: allSessions.filter((session) => session.startedAt >= weekStart).length,
    workoutsThisMonth: allSessions.filter((session) => session.startedAt >= monthStart).length,
  }
}

export interface ProgressionPoint {
  sessionId: string
  date: number
  maxWeight: number | null
  totalReps: number
  totalDurationSeconds: number
  volume: number
  estimated1RM: number | null
  completedSets: number
}

export function computeExerciseProgression(
  data: AnalyticsData,
  exerciseId: string,
  range: DateRange,
): ProgressionPoint[] {
  const sessionById = new Map(data.sessions.map((session) => [session.id, session]))
  const relevant = data.exercises.filter(
    (exercise) =>
      exercise.exerciseId === exerciseId &&
      sessionById.has(exercise.sessionId) &&
      !exercise.skipped,
  )
  const bySession = new Map<string, WorkoutExercise[]>()
  for (const exercise of relevant) {
    const list = bySession.get(exercise.sessionId) ?? []
    list.push(exercise)
    bySession.set(exercise.sessionId, list)
  }

  const points: ProgressionPoint[] = []
  for (const [sessionId, exercises] of bySession) {
    const session = sessionById.get(sessionId)
    if (!session || !inRange(session.startedAt, range)) continue
    const exerciseIds = new Set(exercises.map((exercise) => exercise.id))
    const sets = data.sets.filter((set) => exerciseIds.has(set.workoutExerciseId))
    const weighted = exercises.some(isWeighted)

    let maxWeight: number | null = null
    let totalReps = 0
    let totalDurationSeconds = 0
    let volume = 0
    let best1RM: number | null = null
    let completedSets = 0

    for (const exercise of exercises) {
      for (const set of sets) {
        if (set.workoutExerciseId !== exercise.id || !set.completed) continue
        completedSets += 1
        totalReps += setReps(set)
        totalDurationSeconds += set.actualDuration ?? 0
        volume += setVolume(exercise, set)
        if (weighted) {
          if (set.actualWeight !== null) {
            maxWeight = Math.max(maxWeight ?? 0, set.actualWeight)
          }
          const estimate = estimateOneRepMax(set)
          if (estimate !== null) {
            best1RM = Math.max(best1RM ?? 0, estimate)
          }
        }
      }
    }

    points.push({
      sessionId,
      date: session.startedAt,
      maxWeight,
      totalReps,
      totalDurationSeconds,
      volume,
      estimated1RM: best1RM,
      completedSets,
    })
  }

  return points.sort((a, b) => a.date - b.date)
}

export interface SeriesPoint {
  key: string
  label: string
  value: number
}

interface VolumeEntry {
  timestamp: number
  sessionId: string
  value: number
}

function volumeEntries(data: AnalyticsData, range?: DateRange): VolumeEntry[] {
  const exerciseById = new Map(data.exercises.map((exercise) => [exercise.id, exercise]))
  const sessionById = new Map(data.sessions.map((session) => [session.id, session]))
  const perSession = new Map<string, number>()

  for (const set of data.sets) {
    const exercise = exerciseById.get(set.workoutExerciseId)
    if (!exercise || exercise.skipped) continue
    const volume = setVolume(exercise, set)
    if (volume === 0) continue
    perSession.set(exercise.sessionId, (perSession.get(exercise.sessionId) ?? 0) + volume)
  }

  const entries: VolumeEntry[] = []
  for (const [sessionId, value] of perSession) {
    const session = sessionById.get(sessionId)
    if (!session) continue
    if (range && !inRange(session.startedAt, range)) continue
    entries.push({ timestamp: session.startedAt, sessionId, value })
  }
  return entries.sort((a, b) => a.timestamp - b.timestamp)
}

export function computeVolumeBySession(data: AnalyticsData, range?: DateRange): SeriesPoint[] {
  return volumeEntries(data, range).map((entry) => ({
    key: entry.sessionId,
    label: new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short' }).format(
      entry.timestamp,
    ),
    value: entry.value,
  }))
}

function bucketSeries(
  entries: VolumeEntry[],
  bucketStart: (timestamp: number) => number,
  step: (timestamp: number) => number,
  label: (timestamp: number) => string,
  range: DateRange,
  maxBuckets = 80,
): SeriesPoint[] {
  const totals = new Map<number, number>()
  let earliest = Number.POSITIVE_INFINITY
  for (const entry of entries) {
    const key = bucketStart(entry.timestamp)
    totals.set(key, (totals.get(key) ?? 0) + entry.value)
    earliest = Math.min(earliest, entry.timestamp)
  }

  if (entries.length === 0 && range.from === 0) return []

  const rangeStart = range.from > 0 ? range.from : earliest
  const rangeEnd = Math.min(range.to, Date.now())
  const first = bucketStart(rangeStart)
  const last = bucketStart(rangeEnd)

  let buckets = 0
  for (let cursor = first; cursor <= last && buckets <= maxBuckets; cursor = step(cursor)) {
    buckets += 1
  }

  if (buckets > maxBuckets) {
    return [...totals.entries()]
      .sort((a, b) => a[0] - b[0])
      .map(([key, value]) => ({ key: String(key), label: label(key), value }))
  }

  const points: SeriesPoint[] = []
  for (let cursor = first; cursor <= last; cursor = step(cursor)) {
    points.push({ key: String(cursor), label: label(cursor), value: totals.get(cursor) ?? 0 })
  }
  return points
}

function shortDateLabel(timestamp: number): string {
  return new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short' }).format(timestamp)
}

export function computeVolumeByWeek(data: AnalyticsData, range: DateRange): SeriesPoint[] {
  return bucketSeries(
    volumeEntries(data, range),
    (timestamp) => startOfWeek(timestamp),
    (timestamp) => addDays(timestamp, 7),
    shortDateLabel,
    range,
  )
}

export function computeVolumeByMonth(data: AnalyticsData, range: DateRange): SeriesPoint[] {
  return bucketSeries(
    volumeEntries(data, range),
    (timestamp) => startOfMonth(timestamp),
    (timestamp) => addMonths(timestamp, 1),
    (timestamp) =>
      new Intl.DateTimeFormat(undefined, { month: 'short', year: '2-digit' }).format(timestamp),
    range,
    60,
  )
}

export interface NamedValue {
  key: string
  name: string
  value: number
}

export function computeVolumeByExercise(data: AnalyticsData, range?: DateRange): NamedValue[] {
  const exerciseById = new Map(data.exercises.map((exercise) => [exercise.id, exercise]))
  const sessionById = new Map(data.sessions.map((session) => [session.id, session]))
  const totals = new Map<string, { name: string; value: number }>()

  for (const set of data.sets) {
    const exercise = exerciseById.get(set.workoutExerciseId)
    if (!exercise || exercise.skipped) continue
    const session = sessionById.get(exercise.sessionId)
    if (!session) continue
    if (range && !inRange(session.startedAt, range)) continue
    const volume = setVolume(exercise, set)
    if (volume === 0) continue
    const existing = totals.get(exercise.exerciseId) ?? { name: exercise.exerciseName, value: 0 }
    existing.value += volume
    totals.set(exercise.exerciseId, existing)
  }

  return [...totals.entries()]
    .map(([key, entry]) => ({ key, name: entry.name, value: entry.value }))
    .sort((a, b) => b.value - a.value)
}

export function computeVolumeByMuscleGroup(data: AnalyticsData, range?: DateRange): NamedValue[] {
  const exerciseById = new Map(data.exercises.map((exercise) => [exercise.id, exercise]))
  const sessionById = new Map(data.sessions.map((session) => [session.id, session]))
  const totals = new Map<MuscleGroup, number>()

  for (const set of data.sets) {
    const exercise = exerciseById.get(set.workoutExerciseId)
    if (!exercise || exercise.skipped) continue
    const session = sessionById.get(exercise.sessionId)
    if (!session) continue
    if (range && !inRange(session.startedAt, range)) continue
    const volume = setVolume(exercise, set)
    if (volume === 0) continue
    totals.set(
      exercise.muscleGroupSnapshot,
      (totals.get(exercise.muscleGroupSnapshot) ?? 0) + volume,
    )
  }

  return [...totals.entries()]
    .map(([muscleGroup, value]) => ({ key: muscleGroup, name: muscleGroup, value }))
    .sort((a, b) => b.value - a.value)
}

export interface MuscleGroupStats {
  muscleGroup: MuscleGroup
  sets: number
  volume: number
  workouts: number
}

export function computeMuscleGroupStats(
  data: AnalyticsData,
  range: DateRange,
): MuscleGroupStats[] {
  const scoped = filterDataByRange(data, range)
  const stats = new Map<MuscleGroup, { sets: number; volume: number; sessions: Set<string> }>()

  for (const exercise of scoped.exercises) {
    if (exercise.skipped) continue
    const entry = stats.get(exercise.muscleGroupSnapshot) ?? {
      sets: 0,
      volume: 0,
      sessions: new Set<string>(),
    }
    for (const set of scoped.sets) {
      if (set.workoutExerciseId !== exercise.id || !set.completed) continue
      entry.sets += 1
      entry.volume += setVolume(exercise, set)
      entry.sessions.add(exercise.sessionId)
    }
    stats.set(exercise.muscleGroupSnapshot, entry)
  }

  return [...stats.entries()]
    .map(([muscleGroup, entry]) => ({
      muscleGroup,
      sets: entry.sets,
      volume: entry.volume,
      workouts: entry.sessions.size,
    }))
    .filter((entry) => entry.sets > 0)
    .sort((a, b) => b.sets - a.sets)
}

export interface WeeklyMuscleGroupSeries {
  labels: string[]
  series: { muscleGroup: MuscleGroup; values: number[] }[]
}

export function computeWeeklyMuscleGroupSets(
  data: AnalyticsData,
  range: DateRange,
  maxWeeks = 12,
): WeeklyMuscleGroupSeries {
  const end = Math.min(range.to, Date.now())
  const firstWeek = Math.max(startOfWeek(range.from), startOfWeek(addDays(end, -7 * (maxWeeks - 1))))
  const labels: string[] = []
  const weekStarts: number[] = []
  for (let cursor = firstWeek; cursor <= startOfWeek(end); cursor = addDays(cursor, 7)) {
    weekStarts.push(cursor)
    labels.push(shortDateLabel(cursor))
  }

  const scoped = filterDataByRange(data, range)
  const exerciseById = new Map(scoped.exercises.map((exercise) => [exercise.id, exercise]))
  const totals = new Map<MuscleGroup, number[]>()

  for (const set of scoped.sets) {
    if (!set.completed) continue
    const exercise = exerciseById.get(set.workoutExerciseId)
    if (!exercise) continue
    const session = scoped.sessions.find((item) => item.id === exercise.sessionId)
    if (!session) continue
    const week = startOfWeek(session.startedAt)
    const index = weekStarts.indexOf(week)
    if (index < 0) continue
    const values = totals.get(exercise.muscleGroupSnapshot) ?? new Array(labels.length).fill(0)
    values[index] = (values[index] ?? 0) + 1
    totals.set(exercise.muscleGroupSnapshot, values)
  }

  return {
    labels,
    series: [...totals.entries()]
      .map(([muscleGroup, values]) => ({ muscleGroup, values }))
      .sort((a, b) => b.values.reduce((sum, value) => sum + value, 0) - a.values.reduce((sum, value) => sum + value, 0)),
  }
}

export interface HeatmapCell {
  date: string
  timestamp: number
  workouts: number
  disabled: boolean
}

export function computeHeatmap(
  data: AnalyticsData,
  range: DateRange,
  weeks = 26,
): { cells: HeatmapCell[]; weeks: number } {
  const end = startOfDay(Math.min(range.to, Date.now()))
  const endWeek = startOfWeek(end)
  const start = addDays(endWeek, -7 * (weeks - 1))
  const counts = new Map<string, number>()
  for (const session of filterDataByRange(data, range).sessions) {
    const key = toDayKey(session.startedAt)
    counts.set(key, (counts.get(key) ?? 0) + 1)
  }

  const cells: HeatmapCell[] = []
  const days = weeks * 7
  for (let index = 0; index < days; index += 1) {
    const timestamp = addDays(start, index)
    const key = toDayKey(timestamp)
    cells.push({
      date: key,
      timestamp,
      workouts: counts.get(key) ?? 0,
      disabled: timestamp > end,
    })
  }
  return { cells, weeks }
}

export interface StreakStats {
  current: number
  longest: number
}

export function computeStreaks(sessions: WorkoutSession[], now = Date.now()): StreakStats {
  const weeks = new Set(
    completedSessions({ sessions, exercises: [], sets: [] }).map((session) =>
      startOfWeek(session.startedAt),
    ),
  )
  if (weeks.size === 0) return { current: 0, longest: 0 }

  const sorted = [...weeks].sort((a, b) => a - b)
  let longest = 1
  let run = 1
  for (let index = 1; index < sorted.length; index += 1) {
    if (sorted[index] === addDays(sorted[index - 1], 7)) {
      run += 1
      longest = Math.max(longest, run)
    } else {
      run = 1
    }
  }

  let cursor = startOfWeek(now)
  if (!weeks.has(cursor)) cursor = addDays(cursor, -7)
  let current = 0
  while (weeks.has(cursor)) {
    current += 1
    cursor = addDays(cursor, -7)
  }

  return { current, longest }
}

export interface WeekdayDistribution {
  labels: string[]
  values: number[]
}

export function computeWeekdayDistribution(
  data: AnalyticsData,
  range: DateRange,
): WeekdayDistribution {
  const labels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
  const values = new Array(7).fill(0) as number[]
  for (const session of filterDataByRange(data, range).sessions) {
    const day = (new Date(session.startedAt).getDay() + 6) % 7
    values[day] += 1
  }
  return { labels, values }
}

export function computeAverageDurationByWeek(
  data: AnalyticsData,
  range: DateRange,
): SeriesPoint[] {
  const scoped = filterDataByRange(data, range)
  const totals = new Map<number, { total: number; count: number }>()
  for (const session of scoped.sessions) {
    const key = startOfWeek(session.startedAt)
    const entry = totals.get(key) ?? { total: 0, count: 0 }
    entry.total += session.durationSeconds
    entry.count += 1
    totals.set(key, entry)
  }
  return [...totals.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([key, entry]) => ({
      key: String(key),
      label: shortDateLabel(key),
      value: Math.round(entry.total / Math.max(1, entry.count)),
    }))
}

export function computeWorkoutCountsByWeek(
  data: AnalyticsData,
  range: DateRange,
): SeriesPoint[] {
  const counts = new Map<number, number>()
  for (const session of filterDataByRange(data, range).sessions) {
    const key = startOfWeek(session.startedAt)
    counts.set(key, (counts.get(key) ?? 0) + 1)
  }
  return [...counts.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([key, value]) => ({ key: String(key), label: shortDateLabel(key), value }))
}

export function computeWorkoutCountsByMonth(
  data: AnalyticsData,
  range: DateRange,
): SeriesPoint[] {
  const counts = new Map<number, number>()
  for (const session of filterDataByRange(data, range).sessions) {
    const key = startOfMonth(session.startedAt)
    counts.set(key, (counts.get(key) ?? 0) + 1)
  }
  return [...counts.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([key, value]) => ({
      key: toMonthKey(key),
      label: new Intl.DateTimeFormat(undefined, { month: 'short', year: '2-digit' }).format(key),
      value,
    }))
}

export interface ExerciseRecord {
  exerciseId: string
  exerciseName: string
  maxWeight: number | null
  maxWeightDate: number | null
  bestE1rm: number | null
  bestE1rmReps: number | null
  bestE1rmDate: number | null
  bestReps: { weight: number | null; reps: number; date: number } | null
  bestSessionVolume: number
  bestSessionVolumeDate: number | null
}

export function computePersonalRecords(data: AnalyticsData): ExerciseRecord[] {
  const sessionById = new Map(data.sessions.map((session) => [session.id, session]))
  const records = new Map<string, ExerciseRecord>()
  const sessionVolumes = new Map<string, { volume: number; date: number }>()

  for (const exercise of data.exercises) {
    if (exercise.skipped) continue
    const session = sessionById.get(exercise.sessionId)
    if (!session) continue
    let record = records.get(exercise.exerciseId)
    if (!record) {
      record = {
        exerciseId: exercise.exerciseId,
        exerciseName: exercise.exerciseName,
        maxWeight: null,
        maxWeightDate: null,
        bestE1rm: null,
        bestE1rmReps: null,
        bestE1rmDate: null,
        bestReps: null,
        bestSessionVolume: 0,
        bestSessionVolumeDate: null,
      }
      records.set(exercise.exerciseId, record)
    }

    for (const set of data.sets) {
      if (set.workoutExerciseId !== exercise.id || !set.completed) continue
      if (isWeighted(exercise) && set.actualWeight !== null) {
        if (record.maxWeight === null || set.actualWeight > record.maxWeight) {
          record.maxWeight = set.actualWeight
          record.maxWeightDate = session.startedAt
        }
        const estimate = estimateOneRepMax(set)
        if (estimate !== null && (record.bestE1rm === null || estimate > record.bestE1rm)) {
          record.bestE1rm = estimate
          record.bestE1rmReps = set.actualReps
          record.bestE1rmDate = session.startedAt
        }
      }
      if (set.actualReps !== null) {
        const current = record.bestReps
        const heavierAtSameReps =
          current !== null &&
          set.actualReps === current.reps &&
          (set.actualWeight ?? 0) > (current.weight ?? 0)
        if (!current || set.actualReps > current.reps || heavierAtSameReps) {
          record.bestReps = {
            weight: set.actualWeight,
            reps: set.actualReps,
            date: session.startedAt,
          }
        }
      }
      const volume = setVolume(exercise, set)
      if (volume > 0) {
        const key = `${exercise.exerciseId}:${exercise.sessionId}`
        const existing = sessionVolumes.get(key)
        const total = (existing?.volume ?? 0) + volume
        sessionVolumes.set(key, { volume: total, date: session.startedAt })
      }
    }
  }

  for (const record of records.values()) {
    let best = 0
    let bestDate: number | null = null
    for (const [key, entry] of sessionVolumes) {
      if (!key.startsWith(`${record.exerciseId}:`)) continue
      if (entry.volume > best) {
        best = entry.volume
        bestDate = entry.date
      }
    }
    record.bestSessionVolume = best
    record.bestSessionVolumeDate = bestDate
  }

  return [...records.values()].sort((a, b) => a.exerciseName.localeCompare(b.exerciseName))
}

export function exerciseIdsWithData(data: AnalyticsData): { exerciseId: string; name: string }[] {
  const seen = new Map<string, string>()
  for (const exercise of data.exercises) {
    if (!seen.has(exercise.exerciseId)) seen.set(exercise.exerciseId, exercise.exerciseName)
  }
  return [...seen.entries()]
    .map(([exerciseId, name]) => ({ exerciseId, name }))
    .sort((a, b) => a.name.localeCompare(b.name))
}
