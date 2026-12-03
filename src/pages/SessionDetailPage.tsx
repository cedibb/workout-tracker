import { useLiveQuery } from 'dexie-react-hooks'
import { Pencil, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'

import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { NumberField } from '@/components/ui/NumberField'
import { TextArea } from '@/components/ui/TextArea'
import { SetRow } from '@/components/workout/SetRow'
import { db } from '@/db/database'
import { useSettings } from '@/hooks/settingsContext'
import { setVolume } from '@/lib/analytics'
import { formatDateTime, formatDuration } from '@/lib/date'
import { formatDecimal, formatWeight, toDisplayVolume } from '@/lib/units'
import {
  deleteSession,
  setSetCompleted,
  updateSessionDetails,
  updateSetValues,
} from '@/services/workouts'
import { cn } from '@/lib/cn'
import type { WorkoutSet } from '@/types'

interface SetDraft {
  actualWeight: number | null
  actualReps: number | null
  actualDuration: number | null
  completed: boolean
}

export function SessionDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { settings } = useSettings()

  const session = useLiveQuery(
    async () => (id ? ((await db.workoutSessions.get(id)) ?? null) : null),
    [id],
  )
  const exercises = useLiveQuery(
    async () => (id ? db.workoutExercises.where('sessionId').equals(id).sortBy('position') : []),
    [id],
  )
  const exerciseKey = (exercises ?? []).map((exercise) => exercise.id).join(',')
  const sets = useLiveQuery<WorkoutSet[]>(
    async () =>
      exerciseKey
        ? db.workoutSets.where('workoutExerciseId').anyOf(exerciseKey.split(',')).toArray()
        : [],
    [exerciseKey],
  )

  const [editing, setEditing] = useState(false)
  const [drafts, setDrafts] = useState<Record<string, SetDraft>>({})
  const [notes, setNotes] = useState('')
  const [durationMinutes, setDurationMinutes] = useState<number | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const allSets = useMemo(() => sets ?? [], [sets])
  const allExercises = useMemo(() => exercises ?? [], [exercises])

  const totals = useMemo(() => {
    const exerciseById = new Map(allExercises.map((exercise) => [exercise.id, exercise]))
    let completedSets = 0
    let totalSets = 0
    let volume = 0
    for (const set of allSets) {
      const exercise = exerciseById.get(set.workoutExerciseId)
      if (!exercise || exercise.skipped) continue
      totalSets += 1
      if (!set.completed) continue
      completedSets += 1
      volume += setVolume(exercise, set)
    }
    return {
      completedSets,
      totalSets,
      volume,
      completedExercises: allExercises.filter(
        (exercise) =>
          !exercise.skipped &&
          allSets.some((set) => set.workoutExerciseId === exercise.id && set.completed),
      ).length,
      totalExercises: allExercises.filter((exercise) => !exercise.skipped).length,
    }
  }, [allExercises, allSets])

  const startEditing = () => {
    const next: Record<string, SetDraft> = {}
    for (const set of allSets) {
      next[set.id] = {
        actualWeight: set.actualWeight,
        actualReps: set.actualReps,
        actualDuration: set.actualDuration,
        completed: set.completed,
      }
    }
    setDrafts(next)
    setNotes(session?.notes ?? '')
    setDurationMinutes(
      session ? Math.round((session.durationSeconds / 60) * 10) / 10 : null,
    )
    setError(null)
    setEditing(true)
  }

  const handleSave = async () => {
    if (!session) return
    setBusy(true)
    setError(null)
    try {
      for (const set of allSets) {
        const draft = drafts[set.id]
        if (!draft) continue
        await updateSetValues(set.id, {
          actualWeight: draft.actualWeight,
          actualReps: draft.actualReps,
          actualDuration: draft.actualDuration,
        })
        if (draft.completed !== set.completed) {
          await setSetCompleted(set.id, draft.completed)
        }
      }
      await updateSessionDetails(session.id, {
        notes,
        durationSeconds: (durationMinutes ?? 0) * 60,
      })
      setEditing(false)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not save changes')
    } finally {
      setBusy(false)
    }
  }

  if (session === undefined || exercises === undefined || sets === undefined) {
    return <p className="px-4 py-8 text-sm text-muted">Loading workout…</p>
  }

  if (session === null) {
    return (
      <div className="px-4 py-8">
        <p className="text-sm text-muted">This workout no longer exists.</p>
        <Button className="mt-3" onClick={() => navigate('/history')}>
          Back to history
        </Button>
      </div>
    )
  }

  const setsByExercise = new Map<string, WorkoutSet[]>()
  for (const set of allSets) {
    const list = setsByExercise.get(set.workoutExerciseId) ?? []
    list.push(set)
    setsByExercise.set(set.workoutExerciseId, list)
  }

  const updateDraft = (setId: string, patch: Partial<SetDraft>) => {
    setDrafts((current) => {
      const existing = current[setId]
      if (!existing) return current
      return { ...current, [setId]: { ...existing, ...patch } }
    })
  }

  return (
    <div>
      <PageHeader
        title={session.routineName}
        subtitle={formatDateTime(session.startedAt)}
        backTo="/history"
        actions={
          editing ? (
            <Button size="sm" variant="primary" onClick={() => void handleSave()} disabled={busy}>
              {busy ? 'Saving…' : 'Save'}
            </Button>
          ) : (
            <Button size="sm" onClick={startEditing}>
              <Pencil size={14} /> Edit
            </Button>
          )
        }
      />

      <div className="space-y-3 px-4 py-4 pb-10">
        <Card className="grid grid-cols-2 gap-2 p-4">
          <div>
            <p className="text-[11px] tracking-wide text-muted uppercase">Duration</p>
            {editing ? (
              <NumberField
                label="Minutes"
                value={durationMinutes}
                onChange={setDurationMinutes}
                inputMode="decimal"
                min={0}
                className="mt-1"
              />
            ) : (
              <p className="text-lg font-semibold">{formatDuration(session.durationSeconds)}</p>
            )}
          </div>
          <div>
            <p className="text-[11px] tracking-wide text-muted uppercase">Volume</p>
            <p className="text-lg font-semibold">
              {formatDecimal(toDisplayVolume(totals.volume, settings.weightUnit), 0)}{' '}
              <span className="text-xs font-normal text-muted">{settings.weightUnit}</span>
            </p>
          </div>
          <div>
            <p className="text-[11px] tracking-wide text-muted uppercase">Sets</p>
            <p className="text-sm">
              {totals.completedSets}/{totals.totalSets}
            </p>
          </div>
          <div>
            <p className="text-[11px] tracking-wide text-muted uppercase">Exercises</p>
            <p className="text-sm">
              {totals.completedExercises}/{totals.totalExercises}
            </p>
          </div>
        </Card>

        {editing ? (
          <TextArea label="Workout notes" value={notes} onChange={setNotes} rows={2} />
        ) : (
          session.notes && (
            <Card className="p-3">
              <p className="text-[11px] tracking-wide text-muted uppercase">Notes</p>
              <p className="mt-1 text-sm whitespace-pre-wrap">{session.notes}</p>
            </Card>
          )
        )}

        {error && <p className="text-sm text-danger">{error}</p>}

        {allExercises.map((exercise) => {
          const exerciseSets = (setsByExercise.get(exercise.id) ?? []).sort(
            (a, b) => a.setNumber - b.setNumber,
          )
          return (
            <Card key={exercise.id} className="px-3 py-3">
              <div className="flex items-baseline justify-between gap-2">
                <h2
                  className={cn(
                    'truncate font-medium',
                    exercise.skipped && 'text-muted line-through',
                  )}
                >
                  {exercise.exerciseName}
                </h2>
                <span className="shrink-0 text-xs text-muted">
                  {exercise.muscleGroupSnapshot}
                </span>
              </div>
              {exercise.notes && (
                <p className="mt-0.5 text-xs text-muted">{exercise.notes}</p>
              )}

              <div className="mt-2 space-y-0.5">
                {exerciseSets.map((set) =>
                  editing ? (
                    <SetRow
                      key={set.id}
                      exercise={exercise}
                      set={{
                        ...set,
                        actualWeight: drafts[set.id]?.actualWeight ?? null,
                        actualReps: drafts[set.id]?.actualReps ?? null,
                        actualDuration: drafts[set.id]?.actualDuration ?? null,
                        completed: drafts[set.id]?.completed ?? false,
                      }}
                      unit={settings.weightUnit}
                      onToggle={(completed) => updateDraft(set.id, { completed })}
                      onChangeWeight={(kg) => updateDraft(set.id, { actualWeight: kg })}
                      onChangeReps={(reps) => updateDraft(set.id, { actualReps: reps })}
                      onChangeDuration={(seconds) =>
                        updateDraft(set.id, { actualDuration: seconds })
                      }
                    />
                  ) : (
                    <div
                      key={set.id}
                      className={cn(
                        'flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-sm',
                        set.completed ? 'bg-accent-soft/40' : 'opacity-60',
                      )}
                    >
                      <span className="text-xs text-muted">Set {set.setNumber}</span>
                      <span className="tabular-nums">
                        {exercise.exerciseTypeSnapshot === 'weight-reps' &&
                          (set.actualWeight === null
                            ? `${set.actualReps ?? '—'} reps`
                            : `${formatWeight(set.actualWeight, settings.weightUnit)} × ${set.actualReps ?? '—'}`)}
                        {exercise.exerciseTypeSnapshot === 'bodyweight-reps' &&
                          `${set.actualReps ?? '—'} reps`}
                        {exercise.exerciseTypeSnapshot === 'duration' &&
                          `${set.actualDuration ?? '—'} s`}
                      </span>
                      <span className="w-14 text-right text-xs text-muted">
                        {set.completed ? 'Done' : 'Not done'}
                      </span>
                    </div>
                  ),
                )}
              </div>
            </Card>
          )
        })}

        {editing ? (
          <Button block onClick={() => setEditing(false)}>
            Cancel editing
          </Button>
        ) : (
          <Button block variant="ghost" className="text-danger" onClick={() => setConfirmDelete(true)}>
            <Trash2 size={16} /> Delete workout
          </Button>
        )}
      </div>

      <ConfirmDialog
        open={confirmDelete}
        title="Delete workout?"
        description="This workout and all of its recorded sets will be permanently deleted. Analytics will be recalculated."
        confirmLabel="Delete workout"
        danger
        onConfirm={async () => {
          await deleteSession(session.id)
          navigate('/history', { replace: true })
        }}
        onCancel={() => setConfirmDelete(false)}
      />
    </div>
  )
}
