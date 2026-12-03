import { Plus, Timer } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'

import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/Button'
import { ProgressBar } from '@/components/ui/ProgressBar'
import { AddExerciseDialog } from '@/components/workout/AddExerciseDialog'
import { ExerciseCard } from '@/components/workout/ExerciseCard'
import { FinishWorkoutDialog } from '@/components/workout/FinishWorkoutDialog'
import { RestTimerBar } from '@/components/workout/RestTimerBar'
import { useActiveWorkout } from '@/hooks/useActiveWorkout'
import { useNow } from '@/hooks/useNow'
import { usePreviousPerformances } from '@/hooks/usePreviousPerformances'
import { useRestTimer } from '@/hooks/restTimerContext'
import { useSettings } from '@/hooks/settingsContext'
import { useWakeLock } from '@/hooks/useWakeLock'
import { formatElapsed } from '@/lib/date'
import {
  addExerciseToWorkout,
  addSet,
  removeLastSet,
  setExerciseSkipped,
  setSetCompleted,
  updateSetValues,
} from '@/services/workouts'
import type { WorkoutExercise, WorkoutSet } from '@/types'

export function ActiveWorkoutPage() {
  const { session, exercises, sets, isLoading } = useActiveWorkout()
  const { settings } = useSettings()
  const rest = useRestTimer()
  const navigate = useNavigate()
  const [addOpen, setAddOpen] = useState(false)
  const [finishOpen, setFinishOpen] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // Prevents the "no active session" redirect from racing the post-finish navigation.
  const leavingRef = useRef(false)

  const now = useNow(1000, Boolean(session))
  useWakeLock(Boolean(session) && settings.screenWakeLockEnabled)

  const exerciseIds = useMemo(
    () => [...new Set(exercises.map((exercise) => exercise.exerciseId))],
    [exercises],
  )
  const previousPerformances = usePreviousPerformances(exerciseIds)

  const setsByExercise = useMemo(() => {
    const map = new Map<string, WorkoutSet[]>()
    for (const set of sets) {
      const list = map.get(set.workoutExerciseId) ?? []
      list.push(set)
      map.set(set.workoutExerciseId, list)
    }
    return map
  }, [sets])

  const progress = useMemo(() => {
    const active = exercises.filter((exercise) => !exercise.skipped)
    const totalSets = active.reduce(
      (total, exercise) => total + (setsByExercise.get(exercise.id)?.length ?? 0),
      0,
    )
    const completedSets = active.reduce(
      (total, exercise) =>
        total +
        (setsByExercise.get(exercise.id)?.filter((set) => set.completed).length ?? 0),
      0,
    )
    return { totalSets, completedSets, ratio: totalSets > 0 ? completedSets / totalSets : 0 }
  }, [exercises, setsByExercise])

  useEffect(() => {
    if (isLoading || session || leavingRef.current) return
    navigate('/workout', { replace: true })
  }, [isLoading, session, navigate])

  if (isLoading) {
    return <p className="px-4 py-8 text-sm text-muted">Loading workout…</p>
  }

  if (!session) return null

  const run = async (action: () => Promise<void>) => {
    setError(null)
    try {
      await action()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Something went wrong')
    }
  }

  const handleToggleSet = (exercise: WorkoutExercise, set: WorkoutSet, completed: boolean) => {
    void run(async () => {
      await setSetCompleted(set.id, completed)
      if (completed && exercise.restSeconds > 0) {
        rest.start(exercise.restSeconds, `${exercise.exerciseName} · set ${set.setNumber}`)
      }
    })
  }

  const startManualRest = () => {
    if (settings.defaultRestSeconds > 0) {
      rest.start(settings.defaultRestSeconds, 'Manual rest')
    }
  }

  const elapsed = now - session.startedAt
  const timerVisible = rest.state.status !== 'idle'

  return (
    <div>
      <PageHeader
        title={session.routineName}
        subtitle={`${progress.completedSets}/${progress.totalSets} sets · ${formatElapsed(elapsed)}`}
        backTo="/workout"
        actions={
          <>
            <button
              type="button"
              onClick={startManualRest}
              aria-label="Start rest timer"
              className="flex h-10 w-10 items-center justify-center rounded-lg text-muted hover:bg-raised hover:text-content"
            >
              <Timer size={19} />
            </button>
            <Button
              size="sm"
              variant="primary"
              onClick={() => setFinishOpen(true)}
              aria-label="Finish workout"
            >
              Finish
            </Button>
          </>
        }
      >
        <div className="px-4 pb-2">
          <ProgressBar value={progress.ratio} label="Workout progress" />
        </div>
      </PageHeader>

      <div
        className={
          timerVisible ? 'space-y-3 px-4 py-4 pb-40' : 'space-y-3 px-4 py-4 pb-8'
        }
      >
        {error && (
          <p className="rounded-xl border border-danger/40 bg-danger/10 px-3 py-2 text-sm text-danger">
            {error}
          </p>
        )}

        {exercises.length === 0 ? (
          <p className="rounded-xl border border-dashed border-subtle px-4 py-8 text-center text-sm text-muted">
            This workout has no exercises yet. Add one below.
          </p>
        ) : (
          exercises.map((exercise) => (
            <ExerciseCard
              key={exercise.id}
              exercise={exercise}
              sets={setsByExercise.get(exercise.id) ?? []}
              previous={previousPerformances[exercise.exerciseId] ?? null}
              unit={settings.weightUnit}
              onToggleSet={(set, completed) => handleToggleSet(exercise, set, completed)}
              onUpdateWeight={(set, kg) =>
                void run(() => updateSetValues(set.id, { actualWeight: kg }))
              }
              onUpdateReps={(set, reps) =>
                void run(() => updateSetValues(set.id, { actualReps: reps }))
              }
              onUpdateDuration={(set, seconds) =>
                void run(() => updateSetValues(set.id, { actualDuration: seconds }))
              }
              onAddSet={() => void run(() => addSet(exercise.id))}
              onRemoveSet={() => void run(() => removeLastSet(exercise.id))}
              onSkip={(skipped) => void run(() => setExerciseSkipped(exercise.id, skipped))}
              onStartRest={() => rest.start(exercise.restSeconds, exercise.exerciseName)}
            />
          ))
        )}

        <Button block variant="secondary" onClick={() => setAddOpen(true)}>
          <Plus size={16} /> Add exercise
        </Button>

        <p className="pt-1 text-center text-xs text-muted">
          Changes are saved automatically on this device.
        </p>
      </div>

      <RestTimerBar />

      <AddExerciseDialog
        open={addOpen}
        onClose={() => setAddOpen(false)}
        onAdd={(exerciseId) => addExerciseToWorkout(session.id, exerciseId)}
      />

      <FinishWorkoutDialog
        open={finishOpen}
        session={session}
        exercises={exercises}
        sets={sets}
        now={now}
        onClose={() => setFinishOpen(false)}
        onSaved={(sessionId) => {
          leavingRef.current = true
          rest.stop()
          navigate(`/history/${sessionId}`, { replace: true })
        }}
        onDiscarded={() => {
          leavingRef.current = true
          rest.stop()
          navigate('/workout', { replace: true })
        }}
      />
    </div>
  )
}
