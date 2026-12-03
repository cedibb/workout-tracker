import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { History as HistoryIcon } from 'lucide-react'

import { PageHeader } from '@/components/layout/PageHeader'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { SelectField } from '@/components/ui/SelectField'
import { useAnalyticsData } from '@/hooks/useAnalyticsData'
import { useSettings } from '@/hooks/settingsContext'
import {
  exerciseIdsWithData,
  filterDataByRange,
  inRange,
  rangeFromPreset,
  sessionTotals,
  type RangePreset,
} from '@/lib/analytics'
import { formatDate, formatDuration, formatTime, fromDateInput } from '@/lib/date'
import { formatDecimal, toDisplayVolume } from '@/lib/units'

type HistoryPreset = Extract<RangePreset, 'all' | '7d' | '30d' | '90d' | 'custom'>

const PRESET_OPTIONS: { value: HistoryPreset; label: string }[] = [
  { value: 'all', label: 'All time' },
  { value: '7d', label: 'Last 7 days' },
  { value: '30d', label: 'Last 30 days' },
  { value: '90d', label: 'Last 90 days' },
  { value: 'custom', label: 'Custom range' },
]

export function HistoryPage() {
  const { data, isLoading } = useAnalyticsData()
  const { settings } = useSettings()
  const [preset, setPreset] = useState<HistoryPreset>('all')
  const [customFrom, setCustomFrom] = useState('')
  const [customTo, setCustomTo] = useState('')
  const [routineFilter, setRoutineFilter] = useState('all')
  const [exerciseFilter, setExerciseFilter] = useState('all')

  const range = useMemo(() => {
    if (preset === 'custom') {
      return {
        from: fromDateInput(customFrom) ?? 0,
        to: fromDateInput(customTo, true) ?? Number.MAX_SAFE_INTEGER,
      }
    }
    return rangeFromPreset(preset)
  }, [preset, customFrom, customTo])

  const routines = useMemo(() => {
    const seen = new Map<string, string>()
    for (const session of data.sessions) {
      const key = session.routineId ?? session.routineName
      if (!seen.has(key)) seen.set(key, session.routineName)
    }
    return [...seen.entries()].map(([value, label]) => ({ value, label }))
  }, [data.sessions])

  const exerciseOptions = useMemo(
    () => exerciseIdsWithData(data).map((item) => ({ value: item.exerciseId, label: item.name })),
    [data],
  )

  const filteredSessions = useMemo(() => {
    const scoped = filterDataByRange(data, range)
    const exercisesBySession = new Map<string, Set<string>>()
    for (const exercise of scoped.exercises) {
      const set = exercisesBySession.get(exercise.sessionId) ?? new Set<string>()
      set.add(exercise.exerciseId)
      exercisesBySession.set(exercise.sessionId, set)
    }
    return [...scoped.sessions]
      .filter((session) => inRange(session.startedAt, range))
      .filter((session) =>
        routineFilter === 'all'
          ? true
          : (session.routineId ?? session.routineName) === routineFilter,
      )
      .filter((session) =>
        exerciseFilter === 'all'
          ? true
          : exercisesBySession.get(session.id)?.has(exerciseFilter) ?? false,
      )
      .sort((a, b) => b.startedAt - a.startedAt)
  }, [data, range, routineFilter, exerciseFilter])

  return (
    <div>
      <PageHeader title="History" />

      <div className="space-y-3 px-4 py-4">
        <Card className="space-y-3 p-3">
          <SelectField
            label="Date range"
            value={preset}
            onChange={(value) => setPreset(value as HistoryPreset)}
            options={PRESET_OPTIONS}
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
          <div className="grid grid-cols-2 gap-2">
            <SelectField
              label="Routine"
              value={routineFilter}
              onChange={setRoutineFilter}
              options={[{ value: 'all', label: 'All routines' }, ...routines]}
            />
            <SelectField
              label="Exercise"
              value={exerciseFilter}
              onChange={setExerciseFilter}
              options={[{ value: 'all', label: 'All exercises' }, ...exerciseOptions]}
            />
          </div>
        </Card>

        {isLoading ? (
          <p className="px-1 py-4 text-sm text-muted">Loading history…</p>
        ) : filteredSessions.length === 0 ? (
          <EmptyState
            icon={<HistoryIcon size={28} />}
            title="No workouts found"
            description="Completed workouts appear here. Adjust the filters or finish your first workout."
          />
        ) : (
          <>
            <p className="px-1 text-xs text-muted">
              {filteredSessions.length}{' '}
              {filteredSessions.length === 1 ? 'workout' : 'workouts'}
            </p>
            <ul className="space-y-2">
              {filteredSessions.map((session) => {
                const totals = sessionTotals(data, session.id)
                return (
                  <li key={session.id}>
                    <Link to={`/history/${session.id}`} className="block">
                      <Card className="px-4 py-3 hover:bg-raised">
                        <div className="flex items-baseline justify-between gap-2">
                          <p className="truncate font-medium text-content">
                            {session.routineName}
                          </p>
                          <p className="shrink-0 text-xs text-muted">
                            {formatTime(session.startedAt)}
                          </p>
                        </div>
                        <p className="text-xs text-muted">
                          {formatDate(session.startedAt)} · {formatDuration(session.durationSeconds)}
                        </p>
                        <p className="mt-1.5 text-xs text-muted">
                          {totals.completedExercises}/{totals.totalExercises} exercises ·{' '}
                          {totals.completedSets}/{totals.totalSets} sets ·{' '}
                          {formatDecimal(toDisplayVolume(totals.volume, settings.weightUnit), 0)}{' '}
                          {settings.weightUnit}
                        </p>
                      </Card>
                    </Link>
                  </li>
                )
              })}
            </ul>
          </>
        )}
      </div>
    </div>
  )
}
