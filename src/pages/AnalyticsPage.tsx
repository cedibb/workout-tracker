import { BarChart3 } from 'lucide-react'
import { useMemo, useState } from 'react'

import { Heatmap, HeatmapLegend } from '@/components/analytics/Heatmap'
import { StatTile } from '@/components/analytics/StatTile'
import { ValueBars } from '@/components/analytics/ValueBars'
import { ChartView } from '@/components/charts/ChartView'
import { PageHeader } from '@/components/layout/PageHeader'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { SelectField } from '@/components/ui/SelectField'
import { Tabs } from '@/components/ui/Tabs'
import { useAnalyticsData } from '@/hooks/useAnalyticsData'
import { useSettings } from '@/hooks/settingsContext'
import {
  RANGE_PRESETS,
  computeAverageDurationByWeek,
  computeExerciseProgression,
  computeHeatmap,
  computeMuscleGroupStats,
  computeOverview,
  computePersonalRecords,
  computeStreaks,
  computeVolumeByExercise,
  computeVolumeByMonth,
  computeVolumeByMuscleGroup,
  computeVolumeBySession,
  computeVolumeByWeek,
  computeWeeklyMuscleGroupSets,
  computeWeekdayDistribution,
  computeWorkoutCountsByMonth,
  computeWorkoutCountsByWeek,
  exerciseIdsWithData,
  filterDataByRange,
  rangeFromPreset,
  type AnalyticsData,
  type DateRange,
  type RangePreset,
} from '@/lib/analytics'
import { formatDateShort, formatDuration, fromDateInput } from '@/lib/date'
import { formatDecimal, formatWeight, toDisplayVolume, toDisplayWeight } from '@/lib/units'
import type { WeightUnit } from '@/types'

type AnalyticsTab = 'overview' | 'progression' | 'volume' | 'muscles' | 'consistency' | 'records'

const TABS: { value: AnalyticsTab; label: string }[] = [
  { value: 'overview', label: 'Overview' },
  { value: 'progression', label: 'Progression' },
  { value: 'volume', label: 'Volume' },
  { value: 'muscles', label: 'Muscles' },
  { value: 'consistency', label: 'Consistency' },
  { value: 'records', label: 'Records' },
]

function displayWeightValue(kg: number | null, unit: WeightUnit): number | null {
  return kg === null ? null : Math.round(toDisplayWeight(kg, unit) * 10) / 10
}

export function AnalyticsPage() {
  const { data, isLoading } = useAnalyticsData()
  const [tab, setTab] = useState<AnalyticsTab>('overview')
  const [preset, setPreset] = useState<RangePreset>('all')
  const [customFrom, setCustomFrom] = useState('')
  const [customTo, setCustomTo] = useState('')

  const range = useMemo<DateRange>(() => {
    if (preset === 'custom') {
      return {
        from: fromDateInput(customFrom) ?? 0,
        to: fromDateInput(customTo, true) ?? Number.MAX_SAFE_INTEGER,
      }
    }
    return rangeFromPreset(preset)
  }, [preset, customFrom, customTo])

  return (
    <div>
      <PageHeader title="Analytics" />

      <div className="space-y-3 px-4 py-4">
        <Card className="space-y-3 p-3">
          <SelectField
            label="Date range"
            value={preset}
            onChange={(value) => setPreset(value as RangePreset)}
            options={RANGE_PRESETS}
          />
          {preset === 'custom' && (
            <div className="grid grid-cols-2 gap-2">
              <label className="flex flex-col gap-1.5 text-sm font-medium text-muted">
                From
                <input
                  type="date"
                  value={customFrom}
                  onChange={(event) => setCustomFrom(event.target.value)}
                  className="h-11 rounded-xl border border-subtle bg-raised px-3 text-base text-content"
                />
              </label>
              <label className="flex flex-col gap-1.5 text-sm font-medium text-muted">
                To
                <input
                  type="date"
                  value={customTo}
                  onChange={(event) => setCustomTo(event.target.value)}
                  className="h-11 rounded-xl border border-subtle bg-raised px-3 text-base text-content"
                />
              </label>
            </div>
          )}
        </Card>

        <Tabs value={tab} options={TABS} onChange={setTab} />

        {isLoading ? (
          <p className="py-6 text-sm text-muted">Loading analytics…</p>
        ) : data.sessions.length === 0 ? (
          <EmptyState
            icon={<BarChart3 size={28} />}
            title="No completed workouts"
            description="Finish a workout to unlock progression, volume, muscle group and consistency analytics."
          />
        ) : (
          <>
            {tab === 'overview' && <OverviewSection data={data} range={range} />}
            {tab === 'progression' && <ProgressionSection data={data} range={range} />}
            {tab === 'volume' && <VolumeSection data={data} range={range} />}
            {tab === 'muscles' && <MuscleSection data={data} range={range} />}
            {tab === 'consistency' && <ConsistencySection data={data} range={range} />}
            {tab === 'records' && <RecordsSection data={data} range={range} />}
          </>
        )}
      </div>
    </div>
  )
}

function OverviewSection({ data, range }: { data: AnalyticsData; range: DateRange }) {
  const { settings } = useSettings()
  const stats = computeOverview(data, range)

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2">
        <StatTile label="Workouts" value={stats.totalWorkouts} />
        <StatTile label="This week" value={stats.workoutsThisWeek} />
        <StatTile label="This month" value={stats.workoutsThisMonth} />
        <StatTile label="Training days" value={stats.trainingDays} />
        <StatTile label="Sets performed" value={stats.totalSets} />
        <StatTile
          label={`Volume (${settings.weightUnit})`}
          value={formatDecimal(toDisplayVolume(stats.totalVolume, settings.weightUnit), 0)}
        />
        <StatTile label="Avg duration" value={formatDuration(stats.averageDurationSeconds)} />
        <StatTile label="Per week" value={formatDecimal(stats.workoutsPerWeek, 1)} />
      </div>
      <p className="text-xs text-muted">
        Totals cover the selected date range. Volume counts weighted sets only.
      </p>
    </div>
  )
}

function ProgressionSection({ data, range }: { data: AnalyticsData; range: DateRange }) {
  const { settings } = useSettings()
  const options = exerciseIdsWithData(data)
  const [selected, setSelected] = useState('')
  const exerciseId = selected || options[0]?.exerciseId || ''
  const points = exerciseId ? computeExerciseProgression(data, exerciseId, range) : []
  const sample = data.exercises.find((exercise) => exercise.exerciseId === exerciseId)
  const type = sample?.exerciseTypeSnapshot ?? 'weight-reps'
  const weighted = type === 'weight-reps'
  const timed = type === 'duration'
  const unit = settings.weightUnit

  const records = useMemo(
    () => computePersonalRecords(filterDataByRange(data, range)),
    [data, range],
  )
  const record = records.find((item) => item.exerciseId === exerciseId)

  if (options.length === 0) {
    return <p className="text-sm text-muted">No exercises recorded in this range.</p>
  }

  const labels = points.map((point) => formatDateShort(point.date))
  const primarySeries = weighted
    ? [
        { label: `Max weight (${unit})`, data: points.map((point) => displayWeightValue(point.maxWeight, unit)) },
        {
          label: `Est. 1RM (${unit})`,
          data: points.map((point) => displayWeightValue(point.estimated1RM, unit)),
        },
      ]
    : timed
      ? [
          {
            label: 'Duration (min)',
            data: points.map((point) => Math.round((point.totalDurationSeconds / 60) * 10) / 10),
          },
        ]
      : [{ label: 'Total reps', data: points.map((point) => point.totalReps) }]

  const volumeSeries = [
    {
      label: `Volume (${unit})`,
      data: points.map((point) => Math.round(toDisplayVolume(point.volume, unit))),
    },
  ]

  return (
    <div className="space-y-3">
      <SelectField
        label="Exercise"
        value={exerciseId}
        onChange={setSelected}
        options={options.map((option) => ({ value: option.exerciseId, label: option.name }))}
      />

      {points.length === 0 ? (
        <p className="text-sm text-muted">No data for this exercise in the selected range.</p>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-2">
            <StatTile label="Sessions" value={points.length} />
            <StatTile
              label="Completed sets"
              value={points.reduce((total, point) => total + point.completedSets, 0)}
            />
            {weighted && (
              <>
                <StatTile
                  label={`Best weight (${unit})`}
                  value={formatWeight(record?.maxWeight ?? null, unit, false)}
                />
                <StatTile
                  label={`Best est. 1RM (${unit})`}
                  value={
                    record?.bestE1rm
                      ? `${formatDecimal(toDisplayWeight(record.bestE1rm, unit), 1)} (${record.bestE1rmReps} reps)`
                      : '—'
                  }
                />
              </>
            )}
          </div>

          <Card className="p-3">
            <h2 className="mb-2 text-sm font-medium text-content">
              {weighted ? 'Strength progression' : timed ? 'Training duration' : 'Repetitions'}
            </h2>
            <ChartView type="line" labels={labels} series={primarySeries} height={220} />
          </Card>

          {weighted && (
            <Card className="p-3">
              <h2 className="mb-2 text-sm font-medium text-content">Volume per session</h2>
              <ChartView type="bar" labels={labels} series={volumeSeries} height={180} />
            </Card>
          )}

          {!timed && (
            <Card className="p-3">
              <h2 className="mb-2 text-sm font-medium text-content">Total reps per session</h2>
              <ChartView
                type="bar"
                labels={labels}
                series={[{ label: 'Total reps', data: points.map((point) => point.totalReps) }]}
                height={160}
                integerTicks
              />
            </Card>
          )}

          <Card className="p-3">
            <h2 className="mb-2 text-sm font-medium text-content">Completed sets per session</h2>
            <ChartView
              type="bar"
              labels={labels}
              series={[{ label: 'Completed sets', data: points.map((point) => point.completedSets) }]}
              height={160}
              integerTicks
            />
          </Card>

          {weighted && (
            <p className="text-xs text-muted">
              Estimated 1RM uses the Epley formula on sets of 1–10 reps and is an estimate, not a
              tested max.
            </p>
          )}
        </>
      )}
    </div>
  )
}

function VolumeSection({ data, range }: { data: AnalyticsData; range: DateRange }) {
  const { settings } = useSettings()
  const unit = settings.weightUnit
  const byWorkout = computeVolumeBySession(data, range).slice(-20)
  const byWeek = computeVolumeByWeek(data, range)
  const byMonth = computeVolumeByMonth(data, range)
  const byExercise = computeVolumeByExercise(data, range)
  const byMuscle = computeVolumeByMuscleGroup(data, range)

  const totalVolume = byWorkout.reduce((total, point) => total + point.value, 0)

  if (totalVolume === 0 && byExercise.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-subtle px-4 py-8 text-center text-sm text-muted">
        No weighted volume recorded in this range. Bodyweight and duration exercises do not count
        toward volume.
      </p>
    )
  }

  return (
    <div className="space-y-3">
      <Card className="p-3">
        <h2 className="mb-2 text-sm font-medium text-content">
          Volume per workout ({unit})
        </h2>
        <ChartView
          type="bar"
          labels={byWorkout.map((point) => point.label)}
          series={[
            {
              label: 'Volume',
              data: byWorkout.map((point) => Math.round(toDisplayVolume(point.value, unit))),
            },
          ]}
          height={180}
        />
      </Card>

      <Card className="p-3">
        <h2 className="mb-2 text-sm font-medium text-content">Weekly volume ({unit})</h2>
        <ChartView
          type="bar"
          labels={byWeek.map((point) => point.label)}
          series={[
            {
              label: 'Weekly volume',
              data: byWeek.map((point) => Math.round(toDisplayVolume(point.value, unit))),
            },
          ]}
          height={180}
        />
      </Card>

      <Card className="p-3">
        <h2 className="mb-2 text-sm font-medium text-content">Monthly volume ({unit})</h2>
        <ChartView
          type="bar"
          labels={byMonth.map((point) => point.label)}
          series={[
            {
              label: 'Monthly volume',
              data: byMonth.map((point) => Math.round(toDisplayVolume(point.value, unit))),
            },
          ]}
          height={180}
        />
      </Card>

      <Card className="p-3">
        <h2 className="mb-2 text-sm font-medium text-content">Volume by exercise</h2>
        <ValueBars
          items={byExercise.map((item) => ({
            key: item.key,
            name: item.name,
            value: toDisplayVolume(item.value, unit),
          }))}
          unit={unit}
          emptyLabel="No volume recorded."
        />
      </Card>

      <Card className="p-3">
        <h2 className="mb-2 text-sm font-medium text-content">Volume by muscle group</h2>
        <ValueBars
          items={byMuscle.map((item) => ({
            key: item.key,
            name: item.name,
            value: toDisplayVolume(item.value, unit),
          }))}
          unit={unit}
          emptyLabel="No volume recorded."
        />
      </Card>

      <p className="text-xs text-muted">
        Volume = weight × reps across completed weighted sets. Weekly and monthly charts use{' '}
        {unit === 'kg' ? 'kilograms' : 'pounds'} converted from stored kilograms.
      </p>
    </div>
  )
}

function MuscleSection({ data, range }: { data: AnalyticsData; range: DateRange }) {
  const { settings } = useSettings()
  const stats = computeMuscleGroupStats(data, range)
  const weekly = computeWeeklyMuscleGroupSets(data, range)

  if (stats.length === 0) {
    return <p className="text-sm text-muted">No completed sets in this range.</p>
  }

  return (
    <div className="space-y-3">
      <Card className="p-3">
        <h2 className="mb-2 text-sm font-medium text-content">Completed sets per week</h2>
        {weekly.labels.length > 0 && weekly.series.length > 0 ? (
          <ChartView
            type="bar"
            labels={weekly.labels}
            series={weekly.series.map((series) => ({
              label: series.muscleGroup,
              data: series.values,
            }))}
            height={220}
            stacked
            integerTicks
          />
        ) : (
          <p className="text-sm text-muted">No weekly data.</p>
        )}
      </Card>

      <Card className="p-3">
        <h2 className="mb-2 text-sm font-medium text-content">Sets carried per muscle group</h2>
        <ValueBars
          items={stats.map((entry) => ({
            key: entry.muscleGroup,
            name: entry.muscleGroup,
            value: entry.sets,
          }))}
          emptyLabel="No sets recorded."
        />
      </Card>

      <Card className="p-3">
        <h2 className="mb-2 text-sm font-medium text-content">
          Volume by muscle group ({settings.weightUnit})
        </h2>
        <ValueBars
          items={stats
            .filter((entry) => entry.volume > 0)
            .map((entry) => ({
              key: entry.muscleGroup,
              name: entry.muscleGroup,
              value: toDisplayVolume(entry.volume, settings.weightUnit),
            }))}
          unit={settings.weightUnit}
          emptyLabel="No weighted volume recorded."
        />
      </Card>

      <Card className="p-3">
        <h2 className="mb-2 text-sm font-medium text-content">Training frequency</h2>
        <ul className="space-y-1.5 text-sm">
          {stats.map((entry) => (
            <li key={entry.muscleGroup} className="flex justify-between gap-2">
              <span className="text-content">{entry.muscleGroup}</span>
              <span className="text-muted">
                {entry.workouts} {entry.workouts === 1 ? 'workout' : 'workouts'} · {entry.sets} sets
              </span>
            </li>
          ))}
        </ul>
      </Card>

      <p className="text-xs text-muted">
        Aggregates use the primary muscle group of each exercise to avoid double counting.
      </p>
    </div>
  )
}

function ConsistencySection({ data, range }: { data: AnalyticsData; range: DateRange }) {
  const heatmap = computeHeatmap(data, range)
  const streaks = computeStreaks(data.sessions)
  const overview = computeOverview(data, range)
  const weekday = computeWeekdayDistribution(data, range)
  const weekly = computeWorkoutCountsByWeek(data, range)
  const monthly = computeWorkoutCountsByMonth(data, range)
  const averageDuration = computeAverageDurationByWeek(data, range)

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2">
        <StatTile label="Current streak" value={`${streaks.current} wk`} />
        <StatTile label="Longest streak" value={`${streaks.longest} wk`} />
        <StatTile label="Avg duration" value={formatDuration(overview.averageDurationSeconds)} />
        <StatTile label="Per week" value={formatDecimal(overview.workoutsPerWeek, 1)} />
      </div>

      <Card className="space-y-2 p-3">
        <h2 className="text-sm font-medium text-content">Last 26 weeks</h2>
        <Heatmap
          cells={heatmap.cells}
          label={`${overview.totalWorkouts} workouts across the displayed ${heatmap.weeks} weeks`}
        />
        <HeatmapLegend />
      </Card>

      <Card className="p-3">
        <h2 className="mb-2 text-sm font-medium text-content">Training days by weekday</h2>
        <ChartView
          type="bar"
          labels={weekday.labels}
          series={[{ label: 'Workouts', data: weekday.values }]}
          height={180}
          integerTicks
        />
      </Card>

      <Card className="p-3">
        <h2 className="mb-2 text-sm font-medium text-content">Workouts per week</h2>
        <ChartView
          type="bar"
          labels={weekly.map((point) => point.label)}
          series={[{ label: 'Workouts', data: weekly.map((point) => point.value) }]}
          height={180}
          integerTicks
        />
      </Card>

      <Card className="p-3">
        <h2 className="mb-2 text-sm font-medium text-content">Workouts per month</h2>
        <ChartView
          type="bar"
          labels={monthly.map((point) => point.label)}
          series={[{ label: 'Workouts', data: monthly.map((point) => point.value) }]}
          height={180}
          integerTicks
        />
      </Card>

      <Card className="p-3">
        <h2 className="mb-2 text-sm font-medium text-content">Average duration (minutes)</h2>
        <ChartView
          type="line"
          labels={averageDuration.map((point) => point.label)}
          series={[
            {
              label: 'Avg minutes',
              data: averageDuration.map((point) => Math.round((point.value / 60) * 10) / 10),
            },
          ]}
          height={180}
        />
      </Card>
    </div>
  )
}

function RecordsSection({ data, range }: { data: AnalyticsData; range: DateRange }) {
  const { settings } = useSettings()
  const unit = settings.weightUnit
  const records = useMemo(
    () =>
      computePersonalRecords(filterDataByRange(data, range))
        .filter(
          (record) =>
            record.maxWeight !== null || record.bestReps !== null || record.bestSessionVolume > 0,
        )
        .sort((a, b) => a.exerciseName.localeCompare(b.exerciseName)),
    [data, range],
  )

  if (records.length === 0) {
    return <p className="text-sm text-muted">No personal records in this range yet.</p>
  }

  return (
    <div className="space-y-2">
      {records.map((record) => (
        <Card key={record.exerciseId} className="p-3">
          <h2 className="font-medium text-content">{record.exerciseName}</h2>
          <dl className="mt-1.5 grid grid-cols-2 gap-x-3 gap-y-1 text-sm">
            <div className="flex justify-between gap-2">
              <dt className="text-muted">Top weight</dt>
              <dd className="tabular-nums">
                {record.maxWeight === null ? '—' : formatWeight(record.maxWeight, unit)}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-muted">Est. 1RM</dt>
              <dd className="tabular-nums">
                {record.bestE1rm === null
                  ? '—'
                  : `${formatDecimal(toDisplayWeight(record.bestE1rm, unit), 1)} ${unit}`}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-muted">Most reps</dt>
              <dd className="tabular-nums">
                {record.bestReps === null
                  ? '—'
                  : `${record.bestReps.reps}${
                      record.bestReps.weight
                        ? ` @ ${formatWeight(record.bestReps.weight, unit)}`
                        : ''
                    }`}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-muted">Best session</dt>
              <dd className="tabular-nums">
                {record.bestSessionVolume > 0
                  ? `${formatDecimal(toDisplayVolume(record.bestSessionVolume, unit), 0)} ${unit}`
                  : '—'}
              </dd>
            </div>
          </dl>
          {record.bestE1rm !== null && (
            <p className="mt-1 text-[11px] text-muted">
              Estimated 1RM (Epley, ≤10 reps) — not a tested maximum.
            </p>
          )}
        </Card>
      ))}
    </div>
  )
}
