import { describe, expect, it } from 'vitest'

import type { MuscleGroup, WorkoutExercise, WorkoutSession, WorkoutSet } from '@/types'
import {
  computeAverageDurationByWeek,
  computeExerciseProgression,
  computeHeatmap,
  computeMuscleGroupStats,
  computeOverview,
  computePersonalRecords,
  computeStreaks,
  computeVolumeByExercise,
  computeVolumeBySession,
  computeVolumeByWeek,
  computeWeeklyMuscleGroupSets,
  computeWeekdayDistribution,
  computeWorkoutCountsByWeek,
  estimateOneRepMax,
  filterDataByRange,
  rangeFromPreset,
  sessionTotals,
  type AnalyticsData,
} from './analytics'
import { toDayKey } from './date'

const at = (iso: string): number => new Date(iso).getTime()

function session(id: string, iso: string, durationSeconds: number): WorkoutSession {
  return {
    id,
    routineId: 'routine-1',
    routineName: 'Upper body',
    startedAt: at(iso),
    finishedAt: at(iso) + durationSeconds * 1000,
    durationSeconds,
    status: 'completed',
    notes: '',
  }
}

function exercise(
  id: string,
  sessionId: string,
  exerciseId: string,
  name: string,
  muscle: MuscleGroup,
  type: WorkoutExercise['exerciseTypeSnapshot'] = 'weight-reps',
  position = 0,
): WorkoutExercise {
  return {
    id,
    sessionId,
    exerciseId,
    exerciseName: name,
    muscleGroupSnapshot: muscle,
    exerciseTypeSnapshot: type,
    position,
    notes: '',
    restSeconds: 90,
    skipped: false,
  }
}

function set(
  id: string,
  workoutExerciseId: string,
  setNumber: number,
  weight: number | null,
  reps: number | null,
  completed = true,
): WorkoutSet {
  return {
    id,
    workoutExerciseId,
    setNumber,
    targetWeight: weight,
    targetReps: reps,
    targetDuration: null,
    actualWeight: weight,
    actualReps: reps,
    actualDuration: null,
    completed,
    completedAt: completed ? at('2026-01-05T10:10:00') : null,
  }
}

const benchPress = 'bench-press'
const squat = 'squat'
const pullUp = 'pull-up'

function buildData(): AnalyticsData {
  return {
    sessions: [
      session('s1', '2026-01-05T10:00:00', 3600),
      session('s2', '2026-01-12T10:00:00', 1800),
      session('s3', '2026-01-19T10:00:00', 2400),
    ],
    exercises: [
      exercise('e1', 's1', benchPress, 'Bench press', 'Chest'),
      exercise('e2', 's2', benchPress, 'Bench press', 'Chest'),
      exercise('e3', 's2', squat, 'Squat', 'Quadriceps', 'weight-reps', 1),
      exercise('e4', 's3', pullUp, 'Pull-up', 'Back', 'bodyweight-reps'),
    ],
    sets: [
      set('a1', 'e1', 1, 60, 8),
      set('a2', 'e1', 2, 60, 8),
      set('a3', 'e1', 3, 60, 6),
      set('b1', 'e2', 1, 62.5, 8),
      set('b2', 'e2', 2, 62.5, 5),
      set('c1', 'e3', 1, 100, 5),
      set('c2', 'e3', 2, 100, 3, false),
      set('d1', 'e4', 1, null, 10),
    ],
  }
}

const ALL_TIME = { from: 0, to: Number.MAX_SAFE_INTEGER }

describe('estimated one-rep max', () => {
  it('uses the Epley formula for 2-10 reps', () => {
    expect(estimateOneRepMax(set('x', 'e', 1, 60, 8))).toBeCloseTo(76, 5)
    expect(estimateOneRepMax(set('x', 'e', 1, 100, 5))).toBeCloseTo(116.667, 3)
  })

  it('uses the lifted weight for a single repetition', () => {
    expect(estimateOneRepMax(set('x', 'e', 1, 120, 1))).toBe(120)
  })

  it('ignores high-rep, uncompleted and unweighted sets', () => {
    expect(estimateOneRepMax(set('x', 'e', 1, 60, 12))).toBeNull()
    expect(estimateOneRepMax(set('x', 'e', 1, 60, 8, false))).toBeNull()
    expect(estimateOneRepMax(set('x', 'e', 1, null, 8))).toBeNull()
  })
})

describe('overview statistics', () => {
  it('sums completed sets, volume, days and durations', () => {
    const stats = computeOverview(buildData(), ALL_TIME, at('2026-01-20T12:00:00'))
    expect(stats.totalWorkouts).toBe(3)
    expect(stats.totalSets).toBe(7)
    expect(stats.totalVolume).toBeCloseTo(2632.5, 5)
    expect(stats.trainingDays).toBe(3)
    expect(stats.totalDurationSeconds).toBe(7800)
    expect(stats.averageDurationSeconds).toBe(2600)
    expect(stats.workoutsThisWeek).toBe(1)
    expect(stats.workoutsThisMonth).toBe(3)
    expect(stats.workoutsPerWeek).toBeCloseTo(1.355, 3)
  })

  it('respects a bounded range', () => {
    const range = rangeFromPreset('custom', undefined, {
      from: at('2026-01-12T00:00:00'),
      to: at('2026-01-18T23:59:59'),
    })
    const stats = computeOverview(buildData(), range, at('2026-01-20T12:00:00'))
    expect(stats.totalWorkouts).toBe(1)
    expect(stats.totalSets).toBe(3)
    expect(stats.totalVolume).toBeCloseTo(1312.5, 5)
  })
})

describe('session totals', () => {
  it('counts completed sets and exercises', () => {
    const totals = sessionTotals(buildData(), 's2')
    expect(totals.completedSets).toBe(3)
    expect(totals.totalSets).toBe(4)
    expect(totals.completedExercises).toBe(2)
    expect(totals.totalExercises).toBe(2)
    expect(totals.volume).toBeCloseTo(1312.5, 5)
  })
})

describe('exercise progression', () => {
  it('returns one point per session ordered by date', () => {
    const points = computeExerciseProgression(buildData(), benchPress, ALL_TIME)
    expect(points).toHaveLength(2)
    expect(points[0]?.maxWeight).toBe(60)
    expect(points[0]?.totalReps).toBe(22)
    expect(points[0]?.volume).toBeCloseTo(1320, 5)
    expect(points[0]?.estimated1RM).toBeCloseTo(76, 5)
    expect(points[0]?.completedSets).toBe(3)
    expect(points[1]?.maxWeight).toBe(62.5)
    expect(points[1]?.volume).toBeCloseTo(812.5, 5)
  })
})

describe('volume aggregations', () => {
  it('aggregates per session, exercise and week', () => {
    const data = buildData()
    const perSession = computeVolumeBySession(data)
    expect(perSession.map((point) => point.value)).toEqual([1320, 1312.5])

    const perExercise = computeVolumeByExercise(data)
    expect(perExercise[0]).toMatchObject({ key: benchPress, value: 2132.5 })
    expect(perExercise[1]).toMatchObject({ key: squat, value: 500 })

    const weekly = computeVolumeByWeek(data, {
      from: at('2026-01-05T00:00:00'),
      to: at('2026-01-25T23:59:59'),
    })
    expect(weekly).toHaveLength(3)
    expect(weekly[0]?.value).toBeCloseTo(1320, 5)
    expect(weekly[1]?.value).toBeCloseTo(1312.5, 5)
    expect(weekly[2]?.value).toBe(0)
  })

  it('does not count uncompleted sets', () => {
    const data = buildData()
    const squatVolume = computeVolumeByExercise(data).find((item) => item.key === squat)
    expect(squatVolume?.value).toBe(500)
  })
})

describe('muscle group analysis', () => {
  it('uses primary muscle groups and counts distinct workouts', () => {
    const stats = computeMuscleGroupStats(buildData(), ALL_TIME)
    expect(stats).toHaveLength(3)
    const chest = stats.find((entry) => entry.muscleGroup === 'Chest')
    expect(chest).toMatchObject({ sets: 5, workouts: 2 })
    expect(chest?.volume).toBeCloseTo(2132.5, 5)
    const quads = stats.find((entry) => entry.muscleGroup === 'Quadriceps')
    expect(quads).toMatchObject({ sets: 1, workouts: 1 })
  })

  it('builds weekly set series for the chart', () => {
    const series = computeWeeklyMuscleGroupSets(buildData(), {
      from: at('2026-01-05T00:00:00'),
      to: at('2026-01-25T23:59:59'),
    })
    expect(series.labels).toHaveLength(3)
    const chest = series.series.find((entry) => entry.muscleGroup === 'Chest')
    expect(chest?.values).toEqual([3, 2, 0])
    const back = series.series.find((entry) => entry.muscleGroup === 'Back')
    expect(back?.values).toEqual([0, 0, 1])
  })
})

describe('consistency', () => {
  it('computes current and longest week streaks', () => {
    const data = buildData()
    expect(computeStreaks(data.sessions, at('2026-01-20T12:00:00'))).toEqual({
      current: 3,
      longest: 3,
    })
    expect(computeStreaks(data.sessions, at('2026-02-10T12:00:00'))).toEqual({
      current: 0,
      longest: 3,
    })
  })

  it('distributes workouts by weekday', () => {
    const weekday = computeWeekdayDistribution(buildData(), ALL_TIME)
    expect(weekday.labels[0]).toBe('Mon')
    expect(weekday.values[0]).toBe(3)
    expect(weekday.values.slice(1).every((value) => value === 0)).toBe(true)
  })

  it('counts workouts per week', () => {
    const counts = computeWorkoutCountsByWeek(buildData(), {
      from: at('2026-01-05T00:00:00'),
      to: at('2026-01-25T23:59:59'),
    })
    expect(counts.map((point) => point.value)).toEqual([1, 1, 1])
  })

  it('averages duration per week', () => {
    const averages = computeAverageDurationByWeek(buildData(), {
      from: at('2026-01-05T00:00:00'),
      to: at('2026-01-25T23:59:59'),
    })
    expect(averages.map((point) => point.value)).toEqual([3600, 1800, 2400])
  })

  it('marks heatmap days with workouts', () => {
    const heatmap = computeHeatmap(
      buildData(),
      { from: at('2025-12-29T00:00:00'), to: at('2026-01-25T23:59:59') },
      4,
    )
    const days = heatmap.cells.filter((cell) => cell.workouts > 0).map((cell) => cell.date)
    expect(days).toEqual(['2026-01-05', '2026-01-12', '2026-01-19'])
  })
})

describe('personal records', () => {
  it('tracks top weight, estimated 1RM, reps and session volume', () => {
    const records = computePersonalRecords(buildData())
    const bench = records.find((record) => record.exerciseId === benchPress)
    expect(bench?.maxWeight).toBe(62.5)
    expect(bench?.bestE1rm).toBeCloseTo(79.1667, 3)
    expect(bench?.bestE1rmReps).toBe(8)
    expect(bench?.bestReps).toEqual({
      weight: 62.5,
      reps: 8,
      date: at('2026-01-12T10:00:00'),
    })
    expect(bench?.bestSessionVolume).toBeCloseTo(1320, 5)
  })
})

describe('skipped exercises', () => {
  it('are excluded from totals, volume, records and scoped data', () => {
    const data = buildData()
    const skipped = exercise('e5', 's1', 'skipped-exercise', 'Skipped press', 'Chest')
    skipped.skipped = true
    data.exercises.push(skipped)
    data.sets.push(set('z1', 'e5', 1, 100, 10))

    const stats = computeOverview(data, ALL_TIME, at('2026-01-20T12:00:00'))
    expect(stats.totalSets).toBe(7)
    expect(stats.totalVolume).toBeCloseTo(2632.5, 5)

    expect(
      computePersonalRecords(data).find((record) => record.exerciseId === 'skipped-exercise'),
    ).toBeUndefined()
    expect(computeVolumeByExercise(data).some((item) => item.key === 'skipped-exercise')).toBe(false)

    const scoped = filterDataByRange(data, ALL_TIME)
    expect(scoped.exercises.some((item) => item.id === 'e5')).toBe(false)
    expect(scoped.sets.some((item) => item.workoutExerciseId === 'e5')).toBe(false)
  })
})

describe('filtering', () => {
  it('drops sessions and their children outside the range', () => {
    const scoped = filterDataByRange(buildData(), {
      from: at('2026-01-12T00:00:00'),
      to: at('2026-01-12T23:59:59'),
    })
    expect(scoped.sessions).toHaveLength(1)
    expect(scoped.exercises).toHaveLength(2)
    expect(scoped.sets).toHaveLength(4)
    expect(toDayKey(scoped.sessions[0]!.startedAt)).toBe('2026-01-12')
  })
})
