import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronRight, Dumbbell, Info, Play } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'

import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { db } from '@/db/database'
import { useSettings } from '@/hooks/settingsContext'
import { relativeDayLabel } from '@/lib/date'
import { formatTargets } from '@/lib/performance'
import { requestPersistentStorage } from '@/lib/storage'
import { startWorkout } from '@/services/workouts'

export function WorkoutPage() {
  const navigate = useNavigate()
  const { settings } = useSettings()
  const [startingId, setStartingId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const routines = useLiveQuery(() => db.routines.orderBy('updatedAt').reverse().toArray(), [])
  const routineExercises = useLiveQuery(() => db.routineExercises.toArray(), [])
  const exercises = useLiveQuery(() => db.exercises.toArray(), [])
  const activeSession = useLiveQuery(
    () => db.workoutSessions.where('status').equals('active').first(),
    [],
  )

  const activeRoutines = (routines ?? []).filter((routine) => !routine.archived)

  const exerciseById = useMemo(
    () => new Map((exercises ?? []).map((exercise) => [exercise.id, exercise])),
    [exercises],
  )

  const handleStart = async (routineId: string) => {
    if (startingId) return
    setError(null)
    setStartingId(routineId)
    try {
      void requestPersistentStorage()
      await startWorkout(routineId)
      navigate('/workout/active')
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not start workout')
    } finally {
      setStartingId(null)
    }
  }

  return (
    <div>
      <PageHeader title="Workout" subtitle={settings.weightUnit === 'kg' ? 'Kilograms' : 'Pounds'} />

      <div className="space-y-4 px-4 py-4">
        {activeSession && (
          <button
            type="button"
            onClick={() => navigate('/workout/active')}
            className="w-full text-left"
          >
            <Card className="flex items-center gap-3 border-accent/50 bg-accent-soft px-4 py-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-accent text-accent-fg">
                <Play size={18} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-content">
                  Workout in progress
                </span>
                <span className="block truncate text-xs text-muted">
                  {activeSession.routineName} · started {relativeDayLabel(activeSession.startedAt)}
                </span>
              </span>
              <ChevronRight size={18} className="text-muted" />
            </Card>
          </button>
        )}

        {error && (
          <p className="rounded-xl border border-danger/40 bg-danger/10 px-3 py-2 text-sm text-danger">
            {error}
          </p>
        )}

        <section className="space-y-2">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-muted uppercase tracking-wide">
              Start a workout
            </h2>
            <Link to="/routines" className="text-xs text-accent underline-offset-2 hover:underline">
              Manage routines
            </Link>
          </div>

          {activeRoutines.length === 0 ? (
            <EmptyState
              icon={<Dumbbell size={28} />}
              title="No routines yet"
              description="Create a routine with the exercises you want to train, then start it here."
              action={
                <Button variant="primary" onClick={() => navigate('/routines/new')}>
                  Create routine
                </Button>
              }
            />
          ) : (
            <ul className="space-y-2">
              {activeRoutines.map((routine) => {
                const items = (routineExercises ?? []).filter(
                  (exercise) => exercise.routineId === routine.id,
                )
                const first = items[0]
                const firstExercise = first ? exerciseById.get(first.exerciseId) : undefined
                const targetSummary =
                  first && firstExercise
                    ? formatTargets(
                        firstExercise.exerciseType,
                        first.setTargets,
                        settings.weightUnit,
                      )
                    : null
                return (
                  <li key={routine.id}>
                    <Card className="flex items-center gap-3 px-4 py-3">
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium text-content">{routine.name}</p>
                        <p className="truncate text-xs text-muted">
                          {items.length} {items.length === 1 ? 'exercise' : 'exercises'}
                          {targetSummary ? ` · ${targetSummary}` : ''}
                        </p>
                      </div>
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => void handleStart(routine.id)}
                        disabled={startingId !== null || Boolean(activeSession)}
                        aria-label={`Start ${routine.name}`}
                      >
                        {startingId === routine.id ? 'Starting…' : 'Start'}
                      </Button>
                    </Card>
                  </li>
                )
              })}
            </ul>
          )}
        </section>

        <p className="flex items-start gap-2 rounded-xl border border-subtle px-3 py-2.5 text-xs text-muted">
          <Info size={14} className="mt-0.5 shrink-0" />
          Workout progress is saved automatically on this device. You can close the app and resume
          later.
        </p>
      </div>
    </div>
  )
}
