import {
  CheckCircle2,
  ChevronDown,
  Minus,
  Plus,
  SkipForward,
  Timer,
  Undo2,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { cn } from '@/lib/cn'
import { relativeDayLabel } from '@/lib/date'
import { formatPreviousPerformance } from '@/lib/performance'
import type { PreviousPerformance } from '@/services/workouts'
import type { WeightUnit, WorkoutExercise, WorkoutSet } from '@/types'
import { SetRow } from './SetRow'
import { setGridColumns } from './setGrid'

export interface ExerciseCardProps {
  exercise: WorkoutExercise
  sets: WorkoutSet[]
  previous: PreviousPerformance | null
  unit: WeightUnit
  onToggleSet: (set: WorkoutSet, completed: boolean) => void
  onUpdateWeight: (set: WorkoutSet, kg: number | null) => void
  onUpdateReps: (set: WorkoutSet, reps: number | null) => void
  onUpdateDuration: (set: WorkoutSet, seconds: number | null) => void
  onAddSet: () => void
  onRemoveSet: () => void
  onSkip: (skipped: boolean) => void
  onStartRest: () => void
}

export function ExerciseCard({
  exercise,
  sets,
  previous,
  unit,
  onToggleSet,
  onUpdateWeight,
  onUpdateReps,
  onUpdateDuration,
  onAddSet,
  onRemoveSet,
  onSkip,
  onStartRest,
}: ExerciseCardProps) {
  const allComplete = sets.length > 0 && sets.every((set) => set.completed)
  const [expanded, setExpanded] = useState(!allComplete)
  const wasComplete = useRef(allComplete)

  useEffect(() => {
    if (allComplete && !wasComplete.current) setExpanded(false)
    if (!allComplete && wasComplete.current) setExpanded(true)
    wasComplete.current = allComplete
  }, [allComplete])

  const previousSummary = previous
    ? formatPreviousPerformance(exercise, previous.sets, unit)
    : null
  const weighted = exercise.exerciseTypeSnapshot === 'weight-reps'
  const timed = exercise.exerciseTypeSnapshot === 'duration'

  return (
    <Card className={cn('overflow-hidden', allComplete && 'border-accent/40')}>
      <button
        type="button"
        onClick={() => setExpanded((value) => !value)}
        aria-expanded={expanded}
        className="flex w-full items-start gap-2 px-3 py-3 text-left"
      >
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <h3
              className={cn(
                'truncate font-semibold',
                exercise.skipped ? 'text-muted line-through' : 'text-content',
              )}
            >
              {exercise.exerciseName}
            </h3>
            {allComplete && <CheckCircle2 size={16} className="shrink-0 text-accent" />}
            {exercise.skipped && (
              <span className="shrink-0 rounded bg-subtle px-1.5 py-0.5 text-[10px] font-medium text-muted">
                Skipped
              </span>
            )}
          </div>
          <p className="truncate text-xs text-muted">
            {exercise.muscleGroupSnapshot}
            {exercise.restSeconds > 0 ? ` · ${exercise.restSeconds}s rest` : ''}
          </p>
          {exercise.notes && (
            <p className="mt-0.5 line-clamp-2 text-xs text-muted/90">{exercise.notes}</p>
          )}
          {previous && previousSummary && (
            <p className="mt-1 text-xs text-muted">
              Previous ({relativeDayLabel(previous.sessionDate)}):{' '}
              <span className="text-content/80">{previousSummary}</span>
            </p>
          )}
        </div>
        <ChevronDown
          size={18}
          className={cn(
            'mt-1 shrink-0 text-muted transition-transform',
            expanded && 'rotate-180',
          )}
        />
      </button>

      {expanded && (
        <div className="border-t border-subtle px-3 py-2">
          {exercise.skipped ? (
            <div className="flex items-center justify-between gap-2 py-1">
              <p className="text-sm text-muted">This exercise is skipped for this workout.</p>
              <Button size="sm" onClick={() => onSkip(false)}>
                <Undo2 size={14} /> Unskip
              </Button>
            </div>
          ) : (
            <>
              <div
                className={cn(
                  'grid items-center gap-1.5 px-1 pb-1 text-[11px] font-medium text-muted',
                  setGridColumns(exercise),
                )}
              >
                <span className="text-center">Set</span>
                {weighted && <span className="text-center">Weight ({unit})</span>}
                <span className="text-center">{timed ? 'Seconds' : 'Reps'}</span>
                <span className="text-center">Done</span>
              </div>

              <div className="space-y-0.5">
                {sets
                  .slice()
                  .sort((a, b) => a.setNumber - b.setNumber)
                  .map((set) => (
                    <SetRow
                      key={set.id}
                      exercise={exercise}
                      set={set}
                      unit={unit}
                      onToggle={(completed) => onToggleSet(set, completed)}
                      onChangeWeight={(kg) => onUpdateWeight(set, kg)}
                      onChangeReps={(reps) => onUpdateReps(set, reps)}
                      onChangeDuration={(seconds) => onUpdateDuration(set, seconds)}
                    />
                  ))}
              </div>

              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
                <button
                  type="button"
                  onClick={onAddSet}
                  className="flex h-8 items-center gap-1 text-xs font-medium text-accent"
                >
                  <Plus size={14} /> Add set
                </button>
                <button
                  type="button"
                  onClick={onRemoveSet}
                  disabled={sets.length <= 1}
                  className="flex h-8 items-center gap-1 text-xs font-medium text-muted disabled:opacity-40"
                >
                  <Minus size={14} /> Remove set
                </button>
                <button
                  type="button"
                  onClick={onStartRest}
                  disabled={exercise.restSeconds <= 0}
                  className="flex h-8 items-center gap-1 text-xs font-medium text-muted disabled:opacity-40"
                >
                  <Timer size={14} /> Rest {exercise.restSeconds}s
                </button>
                <button
                  type="button"
                  onClick={() => onSkip(true)}
                  className="ml-auto flex h-8 items-center gap-1 text-xs font-medium text-muted hover:text-content"
                >
                  <SkipForward size={14} /> Skip
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </Card>
  )
}
