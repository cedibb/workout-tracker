import { useMemo, useState } from 'react'

import { Button } from '@/components/ui/Button'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { Modal } from '@/components/ui/Modal'
import { TextArea } from '@/components/ui/TextArea'
import { useSettings } from '@/hooks/settingsContext'
import { setVolume } from '@/lib/analytics'
import { formatElapsed } from '@/lib/date'
import { formatDecimal, formatWeight, toDisplayVolume } from '@/lib/units'
import { deleteSession, finishWorkout } from '@/services/workouts'
import type { WorkoutExercise, WorkoutSession, WorkoutSet } from '@/types'

export interface FinishWorkoutDialogProps {
  open: boolean
  session: WorkoutSession
  exercises: WorkoutExercise[]
  sets: WorkoutSet[]
  now: number
  onClose: () => void
  onSaved: (sessionId: string) => void
  onDiscarded: () => void
}

export function FinishWorkoutDialog({
  open,
  session,
  exercises,
  sets,
  now,
  onClose,
  onSaved,
  onDiscarded,
}: FinishWorkoutDialogProps) {
  const { settings } = useSettings()
  const [notes, setNotes] = useState('')
  const [busy, setBusy] = useState(false)
  const [confirmDiscard, setConfirmDiscard] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const summary = useMemo(() => {
    const exerciseById = new Map(exercises.map((exercise) => [exercise.id, exercise]))
    let completedSets = 0
    let totalSets = 0
    let volume = 0
    let topSetWeight: number | null = null
    for (const set of sets) {
      const exercise = exerciseById.get(set.workoutExerciseId)
      if (!exercise || exercise.skipped) continue
      totalSets += 1
      if (!set.completed) continue
      completedSets += 1
      volume += setVolume(exercise, set)
      if (set.actualWeight !== null) {
        topSetWeight = Math.max(topSetWeight ?? 0, set.actualWeight)
      }
    }
    return {
      completedSets,
      totalSets,
      volume,
      topSetWeight,
      durationMs: now - session.startedAt,
    }
  }, [exercises, sets, session.startedAt, now])

  const handleSave = async () => {
    setBusy(true)
    setError(null)
    try {
      await finishWorkout(session.id, notes)
      onSaved(session.id)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not finish workout')
    } finally {
      setBusy(false)
    }
  }

  const handleDiscard = async () => {
    await deleteSession(session.id)
    setConfirmDiscard(false)
    onDiscarded()
  }

  return (
    <>
      <Modal
        open={open && !confirmDiscard}
        onClose={onClose}
        title="Finish workout"
        footer={
          <div className="flex flex-col gap-2">
            <Button block variant="primary" onClick={() => void handleSave()} disabled={busy}>
              {busy ? 'Saving…' : 'Save workout'}
            </Button>
            <Button
              block
              variant="ghost"
              className="text-danger"
              onClick={() => setConfirmDiscard(true)}
              disabled={busy}
            >
              Discard workout
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <div>
            <p className="text-sm font-medium text-content">{session.routineName}</p>
            <p className="text-xs text-muted">
              {formatElapsed(summary.durationMs)} · {summary.completedSets} of {summary.totalSets}{' '}
              sets completed
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-xl border border-subtle bg-raised px-3 py-2">
              <p className="text-[11px] text-muted uppercase">Volume</p>
              <p className="text-base font-semibold">
                {formatDecimal(toDisplayVolume(summary.volume, settings.weightUnit), 0)}{' '}
                <span className="text-xs font-normal text-muted">{settings.weightUnit}</span>
              </p>
            </div>
            <div className="rounded-xl border border-subtle bg-raised px-3 py-2">
              <p className="text-[11px] text-muted uppercase">Top set</p>
              <p className="text-base font-semibold">
                {formatWeight(summary.topSetWeight, settings.weightUnit)}
              </p>
            </div>
          </div>

          {summary.completedSets === 0 && (
            <p className="rounded-xl border border-warning/40 bg-warning/10 px-3 py-2 text-xs text-warning">
              No sets are completed. The workout will be saved with no recorded sets.
            </p>
          )}

          <TextArea
            label="Workout notes (optional)"
            value={notes}
            onChange={setNotes}
            placeholder="How did it go?"
            maxLength={500}
          />

          {error && <p className="text-sm text-danger">{error}</p>}
        </div>
      </Modal>

      <ConfirmDialog
        open={confirmDiscard}
        title="Discard this workout?"
        description="All sets recorded in this session will be permanently deleted. This cannot be undone."
        confirmLabel="Discard workout"
        danger
        onConfirm={handleDiscard}
        onCancel={() => setConfirmDiscard(false)}
      />
    </>
  )
}
